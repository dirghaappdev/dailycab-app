from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, get_password_hash, verify_password
from app.db.database import get_db
from app.db.models import User
from app.schemas.schemas import AuthResponse, LoginRequest, RegisterRequest, UserOut

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _as_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Public self-registration strictly creates a Passenger account with a 6-digit PIN."""
    email_norm = payload.email.strip().lower()
    phone_norm = payload.phone.strip()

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
