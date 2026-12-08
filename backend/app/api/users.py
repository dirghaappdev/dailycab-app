from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_role
from app.db.database import get_db
from app.db.models import User
from app.schemas.schemas import UpdateProfileRequest, UserOut

router = APIRouter(prefix="/users", tags=["Users & Profile"])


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


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.delete(current_user)
    db.commit()
    return None


@router.get("/vendors", response_model=List[UserOut])
def list_vendors(
    _: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    vendors = db.query(User).filter(User.role == "vendor", User.is_active == True).all()  # noqa: E712
    return [UserOut.model_validate(v) for v in vendors]
