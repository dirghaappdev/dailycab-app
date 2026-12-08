import random
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_role
from app.db.database import get_db
from app.db.models import Ride, SeatBooking, User
from app.schemas.schemas import (
    AdminSeatDecisionRequest,
    SeatBookingCreateRequest,
    SeatBookingOut,
    ShareToVendorRequest,
    VendorStatusUpdateRequest,
)

router = APIRouter(prefix="/bookings", tags=["Seat Bookings"])


def _serialize_booking(db: Session, b: SeatBooking) -> SeatBookingOut:
    ride = db.query(Ride).filter(Ride.id == b.ride_id).first()
    vendor = db.query(User).filter(User.id == b.vendor_id).first() if b.vendor_id else None
    return SeatBookingOut(
        id=b.id,
        ride_id=b.ride_id,
        passenger_id=b.passenger_id,
        passenger_name=b.passenger_name,
        passenger_phone=b.passenger_phone,
        seats=b.seats,
        pickup_point=b.pickup_point,
        drop_point=b.drop_point,
        preferred_time=b.preferred_time,
        unit_price=b.unit_price,
        total_amount=b.total_amount,
        payment_method=b.payment_method,
        payment_status=b.payment_status,
        gateway_reference=b.gateway_reference,
        status=b.status,
        vendor_id=b.vendor_id,
        vendor_name=vendor.name if vendor else None,
        vendor_vehicle=f"{vendor.vehicle_name or ''} ({vendor.vehicle_number or ''})".strip() if vendor else None,
        vendor_phone=vendor.phone if vendor else None,
        vendor_status=b.vendor_status,
        vendor_settlement_to_admin=b.vendor_settlement_to_admin,
        admin_note=b.admin_note or "",
        ride_date=ride.ride_date if ride else None,
        ride_source=ride.source if ride else None,
        ride_destination=ride.destination if ride else None,
        ride_vehicle=ride.vehicle_name if ride else None,
        created_at=b.created_at,
    )


@router.get("", response_model=List[SeatBookingOut])
def list_seat_bookings(
    status_filter: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(SeatBooking)
    if current_user.role == "passenger":
        query = query.filter(SeatBooking.passenger_id == current_user.id)
    elif current_user.role == "vendor":
        query = query.filter(SeatBooking.vendor_id == current_user.id)
    elif current_user.role == "helper":
        query = query.filter(SeatBooking.status.in_(["approved", "shared_vendor", "completed"]))

    if status_filter and status_filter != "all":
        query = query.filter(SeatBooking.status == status_filter)

    rows = query.order_by(SeatBooking.created_at.desc()).all()
    return [_serialize_booking(db, r) for r in rows]


@router.post("", response_model=SeatBookingOut, status_code=status.HTTP_201_CREATED)
def create_seat_booking(
    payload: SeatBookingCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ride = db.query(Ride).filter(Ride.id == payload.ride_id).first()
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")

    booking_id = f"BK-{random.randint(1000, 9999)}"
    while db.query(SeatBooking).filter(SeatBooking.id == booking_id).first():
        booking_id = f"BK-{random.randint(1000, 9999)}"

    total_amount = payload.seats * ride.price_per_seat
    booking = SeatBooking(
        id=booking_id,
        ride_id=ride.id,
        passenger_id=current_user.id,
        passenger_name=current_user.name,
        passenger_phone=payload.passenger_phone or current_user.phone,
        seats=payload.seats,
        pickup_point=payload.pickup_point.strip(),
        drop_point=payload.drop_point.strip(),
        preferred_time=payload.preferred_time,
        unit_price=ride.price_per_seat,
        total_amount=total_amount,
        payment_method=payload.payment_method,
        payment_status=payload.payment_status,
        gateway_reference=f"PGW-{random.randint(100000, 999999)}" if payload.payment_status == "Paid" else None,
        status="pending",
        admin_note="Awaiting admin clarification & approval.",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return _serialize_booking(db, booking)


@router.patch("/{booking_id}/decision", response_model=SeatBookingOut)
def admin_decide_seat_booking(
    booking_id: str,
    payload: AdminSeatDecisionRequest,
    _: User = Depends(require_role("admin", "superadmin", "helper")),
    db: Session = Depends(get_db),
):
    booking = db.query(SeatBooking).filter(SeatBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    booking.status = payload.status
    if payload.status == "approved":
        booking.vendor_id = None
        booking.vendor_status = None
    if payload.admin_note is not None:
        booking.admin_note = payload.admin_note

    db.commit()
    db.refresh(booking)
    return _serialize_booking(db, booking)


@router.post("/{booking_id}/share-vendor", response_model=SeatBookingOut)
def share_booking_with_vendor(
    booking_id: str,
    payload: ShareToVendorRequest,
    _: User = Depends(require_role("admin", "superadmin")),
    db: Session = Depends(get_db),
):
    booking = db.query(SeatBooking).filter(SeatBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    vendor = db.query(User).filter(User.id == payload.vendor_id, User.role == "vendor").first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")

    booking.status = "shared_vendor"
    booking.vendor_id = vendor.id
    booking.vendor_status = "accepted"
    booking.vendor_settlement_to_admin = payload.fee_per_seat * booking.seats
    booking.admin_note = payload.admin_note or f"Availability confirmed & shared with {vendor.name}."

    db.commit()
    db.refresh(booking)
    return _serialize_booking(db, booking)


@router.patch("/{booking_id}/vendor-status", response_model=SeatBookingOut)
def vendor_update_trip_status(
    booking_id: str,
    payload: VendorStatusUpdateRequest,
    vendor_user: User = Depends(require_role("vendor")),
    db: Session = Depends(get_db),
):
    booking = (
        db.query(SeatBooking)
        .filter(SeatBooking.id == booking_id, SeatBooking.vendor_id == vendor_user.id)
        .first()
    )
    if not booking:
        raise HTTPException(status_code=404, detail="Shared booking not found for this vendor")

    booking.vendor_status = payload.vendor_status
    if payload.vendor_status == "dropped":
        booking.status = "completed"

    db.commit()
    db.refresh(booking)
    return _serialize_booking(db, booking)
