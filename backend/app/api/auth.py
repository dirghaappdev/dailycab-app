import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, get_password_hash, verify_password
from app.db.database import get_db
from app.db.models import PhoneOtp, User
from app.schemas.schemas import AuthResponse, CheckPhoneRequest, ForgotPinResetRequest, LoginRequest, RegisterRequest, SendOtpRequest, UserOut, VerifyOtpRequest

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _as_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


@router.post("/check-phone")
def check_phone_exists(payload: CheckPhoneRequest, db: Session = Depends(get_db)):
    """Check whether a 10-digit mobile number exists so the UI routes to PIN login or OTP sign-up."""
    phone_norm = payload.phone.strip()
    exists = db.query(User.id).filter(User.phone == phone_norm).first() is not None
    return {"ok": True, "phone": phone_norm, "exists": exists}


@router.post("/send-otp")
def send_phone_otp(payload: SendOtpRequest, db: Session = Depends(get_db)):
    """Generate and store a 6-digit OTP for mobile verification (sign-up or forgot-PIN recovery)."""
    phone_norm = payload.phone.strip()
    purpose = payload.purpose if payload.purpose in ("signup", "forgot_pin") else "signup"
    existing_user = db.query(User).filter(User.phone == phone_norm, User.is_active == True).first()  # noqa: E712

    if purpose == "forgot_pin":
        if not existing_user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active account found for this mobile number.",
            )
    else:
        if db.query(User).filter(User.phone == phone_norm).first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Account with this mobile number already exists.",
            )

    now = datetime.now(timezone.utc)
    rec = db.query(PhoneOtp).filter(PhoneOtp.phone == phone_norm).first()
    if rec and _as_utc(rec.last_sent_at) > now - timedelta(seconds=30):
        wait_secs = max(1, int(((_as_utc(rec.last_sent_at) + timedelta(seconds=30)) - now).total_seconds()) + 1)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {wait_secs} second(s) before requesting another OTP.",
        )

    otp_code = f"{secrets.randbelow(1000000):06d}"
    otp_hash = get_password_hash(otp_code)
    expires_at = now + timedelta(minutes=5)

    if rec:
        rec.purpose = purpose
        rec.otp_hash = otp_hash
        rec.expires_at = expires_at
        rec.attempts = 0
        rec.verified = False
        rec.verification_token = None
        rec.last_sent_at = now
    else:
        db.add(
            PhoneOtp(
                phone=phone_norm,
                purpose=purpose,
                otp_hash=otp_hash,
                expires_at=expires_at,
                attempts=0,
                verified=False,
                verification_token=None,
                last_sent_at=now,
            )
        )
    db.commit()
    return {"ok": True, "phone": phone_norm, "purpose": purpose, "expires_in": 300, "test_otp": otp_code}


@router.post("/verify-otp")
def verify_phone_otp(payload: VerifyOtpRequest, db: Session = Depends(get_db)):
    """Verify a 6-digit mobile OTP and return a short-lived registration verification token."""
    phone_norm = payload.phone.strip()
    rec = db.query(PhoneOtp).filter(PhoneOtp.phone == phone_norm).first()
    if not rec:
        raise HTTPException(status_code=400, detail="No OTP requested for this mobile number.")

    now = datetime.now(timezone.utc)
    if _as_utc(rec.expires_at) < now:
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new OTP.")
    if rec.attempts >= 5:
        raise HTTPException(status_code=429, detail="Too many wrong OTP attempts. Request a new OTP.")

    if not verify_password(payload.otp, rec.otp_hash):
        rec.attempts += 1
        db.commit()
        left = max(0, 5 - rec.attempts)
        raise HTTPException(status_code=400, detail=f"Incorrect OTP. {left} attempt(s) remaining.")

    token = secrets.token_hex(16)
    rec.verified = True
    rec.verification_token = token
    db.commit()
    return {"ok": True, "phone": phone_norm, "verification_token": token}


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Public self-registration strictly creates a Passenger account with a verified mobile OTP and 6-digit PIN."""
    email_norm = payload.email.strip().lower()
    phone_norm = payload.phone.strip()

    otp_rec = db.query(PhoneOtp).filter(PhoneOtp.phone == phone_norm).first()
    if (
        not otp_rec
        or not otp_rec.verified
        or otp_rec.verification_token != payload.verification_token
        or _as_utc(otp_rec.expires_at) < datetime.now(timezone.utc) - timedelta(minutes=15)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please verify your 10-digit mobile number with OTP first.",
        )

    existing = (
        db.query(User)
        .filter((User.phone == phone_norm) | (func.lower(User.email) == email_norm))
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Account with this mobile number or email already exists.",
        )

    user = User(
        role="passenger",
        name=payload.name.strip(),
        phone=phone_norm,
        email=email_norm,
        password_hash=get_password_hash(payload.pin),
        city=payload.city.strip(),
    )
    db.add(user)
    db.delete(otp_rec)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/reset-pin-with-otp", response_model=AuthResponse)
def reset_pin_with_otp(payload: ForgotPinResetRequest, db: Session = Depends(get_db)):
    """Reset a forgotten 6-digit PIN after verifying the user's registered mobile number via OTP."""
    phone_norm = payload.phone.strip()
    otp_rec = db.query(PhoneOtp).filter(PhoneOtp.phone == phone_norm).first()
    if (
        not otp_rec
        or not otp_rec.verified
        or otp_rec.purpose != "forgot_pin"
        or otp_rec.verification_token != payload.verification_token
        or _as_utc(otp_rec.expires_at) < datetime.now(timezone.utc) - timedelta(minutes=15)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please verify your 10-digit mobile number with Forgot PIN OTP first.",
        )

    user = db.query(User).filter(User.phone == phone_norm, User.is_active == True).first()  # noqa: E712
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active account found for this mobile number.")

    user.password_hash = get_password_hash(payload.new_pin)
    user.failed_login_attempts = 0
    user.locked_until = None
    db.delete(otp_rec)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Unified login (no role dropdown) using 6-digit PIN with 5-attempt lockout protection."""
    identifier = payload.identifier.strip().lower()
    user = (
        db.query(User)
        .filter(
            User.is_active == True,  # noqa: E712
            (func.lower(User.email) == identifier) | (User.phone == identifier),
        )
        .first()
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid mobile/email or 6-digit PIN.",
        )

    now = datetime.now(timezone.utc)
    if user.locked_until and _as_utc(user.locked_until) > now:
        remaining_mins = max(1, int((_as_utc(user.locked_until) - now).total_seconds() // 60) + 1)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many wrong PIN attempts. Try again in {remaining_mins} minute(s) or contact Admin.",
        )

    if not verify_password(payload.pin, user.password_hash):
        user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
        if user.failed_login_attempts >= settings.MAX_PIN_ATTEMPTS:
            user.locked_until = now + timedelta(minutes=settings.PIN_LOCKOUT_MINUTES)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Account locked for {settings.PIN_LOCKOUT_MINUTES} minutes after {settings.MAX_PIN_ATTEMPTS} failed PIN attempts.",
            )
        remaining = settings.MAX_PIN_ATTEMPTS - user.failed_login_attempts
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid 6-digit PIN. {remaining} attempt(s) left before temporary lock.",
        )

    user.failed_login_attempts = 0
    user.locked_until = None
    db.commit()

    token = create_access_token(subject=user.id, role=user.role)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/reset-pin-with-otp", response_model=AuthResponse)
def reset_pin_with_otp(payload: ForgotPinResetRequest, db: Session = Depends(get_db)):
    """Reset a forgotten 6-digit PIN after verifying the user's registered mobile number via OTP."""
    phone_norm = payload.phone.strip()
    otp_rec = db.query(PhoneOtp).filter(PhoneOtp.phone == phone_norm).first()
    if (
        not otp_rec
        or not otp_rec.verified
        or otp_rec.purpose != "forgot_pin"
        or otp_rec.verification_token != payload.verification_token
        or _as_utc(otp_rec.expires_at) < datetime.now(timezone.utc) - timedelta(minutes=15)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please verify your 10-digit mobile number with Forgot PIN OTP first.",
        )

    user = db.query(User).filter(User.phone == phone_norm, User.is_active == True).first()  # noqa: E712
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active account found for this mobile number.")

    user.password_hash = get_password_hash(payload.new_pin)
    user.failed_login_attempts = 0
    user.locked_until = None
    db.delete(otp_rec)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))
