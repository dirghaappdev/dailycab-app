from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_role
from app.db.database import get_db
from app.db.models import BackendConfig, ParcelBooking, SeatBooking, User
from app.schemas.schemas import AdminAnalyticsOut, PassengerAnalyticsOut, VendorAnalyticsOut

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/passenger", response_model=PassengerAnalyticsOut)
def get_passenger_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trips = (
        db.query(SeatBooking)
        .filter(
            SeatBooking.passenger_id == current_user.id,
            SeatBooking.status.in_(["approved", "shared_vendor", "completed"]),
        )
        .all()
    )
    parcels = (
        db.query(ParcelBooking)
        .filter(ParcelBooking.passenger_id == current_user.id, ParcelBooking.status != "rejected")
        .count()
    )
    cfg = db.query(BackendConfig).filter(BackendConfig.id == 1).first()
    baseline_per_seat = cfg.alternative_travel_baseline_per_trip if cfg else 1150

    seats_booked = sum(t.seats for t in trips)
    total_spent = sum(t.total_amount for t in trips)
    baseline_cost = seats_booked * baseline_per_seat
    money_saved = max(0, baseline_cost - total_spent)

    return PassengerAnalyticsOut(
        times_traveled=len(trips),
        seats_booked=seats_booked,
        parcels_sent=parcels,
        total_spent=total_spent,
        baseline_cost=baseline_cost,
        money_saved=money_saved,
        approx_km_traveled=len(trips) * 165,
        co2_saved_kg=round(len(trips) * 14.5),
    )


@router.get("/vendor", response_model=VendorAnalyticsOut)
def get_vendor_analytics(
    vendor_user: User = Depends(require_role("vendor")),
    db: Session = Depends(get_db),
):
    shared = (
        db.query(SeatBooking)
        .filter(SeatBooking.vendor_id == vendor_user.id, SeatBooking.status != "rejected")
        .all()
    )
    seats_transported = sum(b.seats for b in shared)
    gross_fare = sum(b.total_amount for b in shared)
    paid_to_admin = sum(b.vendor_settlement_to_admin for b in shared)
    net_earnings = max(0, gross_fare - paid_to_admin)

    return VendorAnalyticsOut(
        seats_transported=seats_transported,
        shared_bookings_count=len(shared),
        gross_fare=gross_fare,
        cost_paid_to_admin=paid_to_admin,
        net_earnings=net_earnings,
    )


@router.get("/admin", response_model=AdminAnalyticsOut)
def get_admin_analytics(
    _: User = Depends(require_role("admin", "superadmin")),
    db: Session = Depends(get_db),
):
    all_seats = db.query(SeatBooking).all()
    all_parcels = db.query(ParcelBooking).all()

    active_seats = [b for b in all_seats if b.status in ("approved", "shared_vendor", "completed")]
    people_transported = sum(b.seats for b in active_seats)
    seats_shared = sum(b.seats for b in active_seats if b.vendor_id)

    direct_seat_rev = sum(b.total_amount for b in active_seats if not b.vendor_id)
    vendor_settlement = sum(b.vendor_settlement_to_admin for b in active_seats if b.vendor_id)

    active_parcels = [p for p in all_parcels if p.status in ("approved", "in_transit", "delivered")]
    parcel_rev = sum(p.final_amount for p in active_parcels)

    return AdminAnalyticsOut(
        people_transported=people_transported,
        parcels_transported=len(active_parcels),
        seats_shared_with_vendors=seats_shared,
        direct_seat_revenue=direct_seat_rev,
        parcel_revenue=parcel_rev,
        vendor_settlement_earnings=vendor_settlement,
        total_earnings=direct_seat_rev + parcel_rev + vendor_settlement,
        pending_seat_requests=sum(1 for b in all_seats if b.status == "pending"),
        pending_parcel_requests=sum(1 for p in all_parcels if p.status == "pending"),
    )
