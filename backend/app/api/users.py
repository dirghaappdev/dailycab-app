from datetime import date, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_role
from app.core.security import get_password_hash, verify_password
from app.db.database import get_db
from app.db.models import User
from app.schemas.schemas import (
    AdminCreateUserRequest,
    AssignUserRoleRequest,
    ChangePinRequest,
    ResetUserPinRequest,
    UpdateProfileRequest,
    UserOut,
)

router = APIRouter(prefix="/users", tags=["Users & Role Management"])


@router.get("/me", response_model=UserOut)
def get_my_profile(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.patch("/me", response_model=UserOut)
def update_my_profile(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for field in [
        "name",
        "phone",
        "email",
        "city",
        "vehicle_name",
        "vehicle_number",
        "available_dates",
        "assigned_hub",
    ]:
        val = getattr(payload, field)
        if val is not None:
            setattr(current_user, field, val)

    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.patch("/me/pin")
def change_my_pin(
    payload: ChangePinRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.current_pin == payload.new_pin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New 6-digit PIN must be different from your current PIN.",
        )
    if not verify_password(payload.current_pin, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current 6-digit PIN is incorrect.",
        )
    current_user.password_hash = get_password_hash(payload.new_pin)
    current_user.failed_login_attempts = 0
    current_user.locked_until = None
    db.commit()
    return {"ok": True}


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "superadmin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The primary Super Admin account cannot be self-deleted.",
        )
    db.delete(current_user)
    db.commit()
    return None


@router.get("", response_model=List[UserOut])
def list_all_users(
    role: Optional[str] = Query(default=None),
    _: User = Depends(require_role("superadmin")),
    db: Session = Depends(get_db),
):
    query = db.query(User)
    if role and role != "all":
        query = query.filter(User.role == role)
    users = query.order_by(User.created_at.desc()).all()
    return [UserOut.model_validate(u) for u in users]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user_manually(
    payload: AdminCreateUserRequest,
    actor: User = Depends(require_role("superadmin")),
    db: Session = Depends(get_db),
):
    if payload.role == "admin" and actor.role != "superadmin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Admin can create Admin accounts.",
        )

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
            detail="User with this mobile number or email already exists.",
        )

    today = date.today()
    user = User(
        role=payload.role,
        name=payload.name.strip(),
        phone=phone_norm,
        email=email_norm,
        password_hash=get_password_hash(payload.pin),
        city=payload.city.strip(),
        vehicle_name=(payload.vehicle_name or "AC Cab") if payload.role == "vendor" else None,
        vehicle_number=(payload.vehicle_number or "MH 17 XX 0000") if payload.role == "vendor" else None,
        available_dates=[(today + timedelta(days=i)).isoformat() for i in range(3)] if payload.role == "vendor" else [],
        assigned_hub=(payload.assigned_hub or f"{payload.city.strip()} Hub") if payload.role == "helper" else None,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.patch("/{user_id}/role", response_model=UserOut)
def assign_user_role(
    user_id: str,
    payload: AssignUserRoleRequest,
    actor: User = Depends(require_role("superadmin")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.role == "superadmin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Admin role cannot be modified.",
        )
    if (payload.role == "admin" or target.role == "admin") and actor.role != "superadmin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Admin can assign or modify Admin roles.",
        )

    target.role = payload.role
    if payload.role == "vendor":
        if payload.vehicle_name is not None:
            target.vehicle_name = payload.vehicle_name
        elif not target.vehicle_name:
            target.vehicle_name = "AC Cab"
        if payload.vehicle_number is not None:
            target.vehicle_number = payload.vehicle_number
        elif not target.vehicle_number:
            target.vehicle_number = "MH 17 XX 0000"
        if not target.available_dates:
            today = date.today()
            target.available_dates = [(today + timedelta(days=i)).isoformat() for i in range(3)]
    elif payload.role == "helper":
        if payload.assigned_hub is not None:
            target.assigned_hub = payload.assigned_hub
        elif not target.assigned_hub:
            target.assigned_hub = f"{target.city or 'Main'} Hub"

    if payload.is_active is not None:
        target.is_active = payload.is_active

    db.commit()
    db.refresh(target)
    return UserOut.model_validate(target)


@router.patch("/{user_id}/pin", response_model=UserOut)
def reset_user_pin(
    user_id: str,
    payload: ResetUserPinRequest,
    actor: User = Depends(require_role("superadmin")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.role == "superadmin" and actor.id != target.id:
        raise HTTPException(status_code=403, detail="Cannot reset Super Admin PIN")
    if target.role == "admin" and actor.role != "superadmin":
        raise HTTPException(status_code=403, detail="Only Super Admin can reset Admin PINs")

    target.password_hash = get_password_hash(payload.new_pin)
    target.failed_login_attempts = 0
    target.locked_until = None
    db.commit()
    db.refresh(target)
    return UserOut.model_validate(target)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_by_superadmin(
    user_id: str,
    _: User = Depends(require_role("superadmin")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.role == "superadmin":
        raise HTTPException(status_code=403, detail="Cannot delete Super Admin")
    db.delete(target)
    db.commit()
    return None


@router.get("/vendors", response_model=List[UserOut])
def list_vendors(
    _: User = Depends(require_role("admin", "superadmin")),
    db: Session = Depends(get_db),
):
    vendors = db.query(User).filter(User.role == "vendor", User.is_active == True).all()  # noqa: E712
    return [UserOut.model_validate(v) for v in vendors]
