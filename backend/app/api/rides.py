from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.database import get_db
from app.db.models import Ride, SeatBooking, User
from app.schemas.schemas import RideCreateRequest, RideOut

router = APIRouter(prefix="/rides", tags=["Rides"])


def _serialize_ride_with_stats(db: Session, ride: Ride) -> RideOut:
    bookings = (
        db.query(SeatBooking)
        .filter(SeatBooking.ride_id == ride.id, SeatBooking.status != "rejected")
        .all()
    )
    total_requested = sum(b.seats for b in bookings)
    approved_primary = sum(
        b.seats for b in bookings if b.status in ("approved", "completed") and not b.vendor_id
    )
    vendor_shared = sum(b.seats for b in bookings if b.vendor_id)
    overflow = max(0, total_requested - ride.capacity)
    remaining = max(0, ride.capacity - approved_primary)

    return RideOut(
        id=ride.id,
        admin_id=ride.admin_id,
        ride_date=ride.ride_date,
        departure_time=ride.departure_time,
        source=ride.source,
        destination=ride.destination,
        pickup_point=ride.pickup_point or "",
        drop_point=ride.drop_point or "",
        vehicle_name=ride.vehicle_name,
        capacity=ride.capacity,
        price_per_seat=ride.price_per_seat,
        parcel_enabled=ride.parcel_enabled,
        notes=ride.notes or "",
        total_requested_seats=total_requested,
        approved_primary_seats=approved_primary,
        vendor_shared_seats=vendor_shared,
        overflow_seats=overflow,
        remaining_primary_seats=remaining,
    )


@router.get("", response_model=List[RideOut])
def list_or_search_rides(
    travel_date: Optional[date] = Query(default=None),
    source: Optional[str] = Query(default=None),
    destination: Optional[str] = Query(default=None),
    parcel_only: bool = Query(default=False),
    include_past: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    query = db.query(Ride)
    if not include_past and not travel_date:
        query = query.filter(Ride.ride_date >= date.today())
    if travel_date:
        query = query.filter(Ride.ride_date == travel_date)
    if source:
        query = query.filter(Ride.source.ilike(f"%{source.strip()}%"))
    if destination:
        query = query.filter(Ride.destination.ilike(f"%{destination.strip()}%"))
    if parcel_only:
        query = query.filter(Ride.parcel_enabled == True)  # noqa: E712

    rides = query.order_by(Ride.ride_date.asc(), Ride.departure_time.asc()).all()
    return [_serialize_ride_with_stats(db, r) for r in rides]


@router.post("", response_model=RideOut, status_code=status.HTTP_201_CREATED)
def create_ride(
    payload: RideCreateRequest,
    admin_user: User = Depends(require_role("admin", "superadmin")),
    db: Session = Depends(get_db),
):
    ride = Ride(
        admin_id=admin_user.id,
        ride_date=payload.ride_date,
        departure_time=payload.departure_time,
        source=payload.source.strip(),
        destination=payload.destination.strip(),
        pickup_point=payload.pickup_point.strip(),
        drop_point=payload.drop_point.strip(),
        vehicle_name=payload.vehicle_name.strip(),
        capacity=payload.capacity,
        price_per_seat=payload.price_per_seat,
        parcel_enabled=payload.parcel_enabled,
        notes=payload.notes.strip(),
    )
    db.add(ride)
    db.commit()
    db.refresh(ride)
    return _serialize_ride_with_stats(db, ride)


@router.delete("/{ride_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_ride(
    ride_id: str,
    _: User = Depends(require_role("admin", "superadmin")),
    db: Session = Depends(get_db),
):
    ride = db.query(Ride).filter(Ride.id == ride_id).first()
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    db.delete(ride)
    db.commit()
    return None
