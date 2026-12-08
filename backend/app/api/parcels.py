import random
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_role
from app.db.database import get_db
from app.db.models import BackendConfig, ParcelBooking, Ride, User
from app.schemas.schemas import (
    ParcelBookingCreateRequest,
    ParcelBookingOut,
    ParcelStatusUpdateRequest,
)

router = APIRouter(prefix="/parcels", tags=["Parcel Bookings"])


def _compute_probable_range(cfg: BackendConfig, weight_id: str, category_id: str):
    weight = next((w for w in cfg.parcel_weights if w["id"] == weight_id), cfg.parcel_weights[0])
    cat = next((c for c in cfg.parcel_categories if c["id"] == category_id), cfg.parcel_categories[0])
    p_min = round(weight["minPrice"] * cat["multiplier"])
    p_max = round(weight["maxPrice"] * cat["multiplier"])
    return weight["label"], p_min, p_max


@router.get("", response_model=List[ParcelBookingOut])
def list_parcels(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(ParcelBooking)
    if current_user.role == "passenger":
        query = query.filter(ParcelBooking.passenger_id == current_user.id)
    elif current_user.role == "helper":
        query = query.filter(ParcelBooking.status.in_(["approved", "in_transit"]))
    rows = query.order_by(ParcelBooking.created_at.desc()).all()
    return [ParcelBookingOut.model_validate(r, from_attributes=True) for r in rows]


@router.post("", response_model=ParcelBookingOut, status_code=status.HTTP_201_CREATED)
def create_parcel_booking(
    payload: ParcelBookingCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ride = db.query(Ride).filter(Ride.id == payload.ride_id).first()
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")

    cfg = db.query(BackendConfig).filter(BackendConfig.id == 1).first()
    if not cfg:
        raise HTTPException(status_code=500, detail="Backend config not initialized")

    weight_label, p_min, p_max = _compute_probable_range(cfg, payload.weight_id, payload.parcel_category)

    pcl_id = f"PCL-{random.randint(1000, 9999)}"
    while db.query(ParcelBooking).filter(ParcelBooking.id == pcl_id).first():
        pcl_id = f"PCL-{random.randint(1000, 9999)}"

    parcel = ParcelBooking(
        id=pcl_id,
        ride_id=ride.id,
        passenger_id=current_user.id,
        sender_name=current_user.name,
        sender_phone=current_user.phone,
        receiver_name=payload.receiver_name.strip(),
        receiver_phone=payload.receiver_phone.strip(),
        source=ride.source,
        destination=ride.destination,
        parcel_type=payload.parcel_type,
        parcel_category=payload.parcel_category,
        weight_id=payload.weight_id,
        weight_label=weight_label,
        probable_min=p_min,
        probable_max=p_max,
        final_amount=round((p_min + p_max) / 2),
        status="pending",
        admin_note="Parcel request raised. Admin will confirm pickup details.",
    )
    db.add(parcel)
    db.commit()
    db.refresh(parcel)
    return ParcelBookingOut.model_validate(parcel, from_attributes=True)


@router.patch("/{parcel_id}/status", response_model=ParcelBookingOut)
def update_parcel_status(
    parcel_id: str,
    payload: ParcelStatusUpdateRequest,
    _: User = Depends(require_role("admin", "superadmin", "helper")),
    db: Session = Depends(get_db),
):
    parcel = db.query(ParcelBooking).filter(ParcelBooking.id == parcel_id).first()
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel booking not found")

    parcel.status = payload.status
    if payload.final_amount is not None:
        parcel.final_amount = payload.final_amount
    if payload.admin_note is not None:
        parcel.admin_note = payload.admin_note

    db.commit()
    db.refresh(parcel)
    return ParcelBookingOut.model_validate(parcel, from_attributes=True)
