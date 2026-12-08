from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_password_hash, verify_password
from app.db.database import get_db
from app.db.models import User
from app.schemas.schemas import AuthResponse, LoginRequest, RegisterRequest, UserOut

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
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
        role=payload.role,
        name=payload.name.strip(),
        phone=phone_norm,
        email=email_norm,
        password_hash=get_password_hash(payload.password),
        city=payload.city.strip(),
        vehicle_name=payload.vehicle_name if payload.role == "vendor" else None,
        vehicle_number=payload.vehicle_number if payload.role == "vendor" else None,
        assigned_hub=payload.assigned_hub if payload.role == "helper" else None,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Unified login endpoint with zero role dropdown: resolves user role automatically."""
    identifier = payload.identifier.strip().lower()
    user = (
        db.query(User)
        .filter(
            User.is_active == True,  # noqa: E712
            (func.lower(User.email) == identifier) | (User.phone == identifier),
        )
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid mobile/email or password.",
        )

    token = create_access_token(subject=user.id, role=user.role)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))
