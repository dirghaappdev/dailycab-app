import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, Date, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship

from app.db.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    role = Column(String(20), nullable=False, default="passenger", index=True)  # passenger | admin | vendor | helper
    name = Column(String(120), nullable=False)
    phone = Column(String(20), nullable=False, unique=True, index=True)
    email = Column(String(160), nullable=False, unique=True, index=True)
    password_hash = Column(String(255), nullable=False)
    city = Column(String(100), nullable=False, default="")

    # Vendor fields
    vehicle_name = Column(String(120), nullable=True)
    vehicle_number = Column(String(40), nullable=True)
    available_dates = Column(JSON, nullable=False, default=list)
    seat_rate_to_admin = Column(Integer, nullable=False, default=120)

    # Helper fields
    assigned_hub = Column(String(160), nullable=True)

    # PIN brute-force protection
    failed_login_attempts = Column(Integer, nullable=False, default=0)
    locked_until = Column(DateTime(timezone=True), nullable=True)

    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class Ride(Base):
    __tablename__ = "rides"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    admin_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    ride_date = Column(Date, nullable=False, index=True)
    departure_time = Column(String(10), nullable=False)
    source = Column(String(150), nullable=False, index=True)
    destination = Column(String(150), nullable=False, index=True)
    vehicle_name = Column(String(120), nullable=False)
    pickup_point = Column(String(160), nullable=False, default="")
    drop_point = Column(String(160), nullable=False, default="")
    via_points = Column(JSON, nullable=False, default=list)
    pickup_spots = Column(JSON, nullable=False, default=list)
    drop_spots = Column(JSON, nullable=False, default=list)
    capacity = Column(Integer, nullable=False)
    price_per_seat = Column(Integer, nullable=False)
    parcel_enabled = Column(Boolean, nullable=False, default=True)
    notes = Column(Text, nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    seat_bookings = relationship("SeatBooking", back_populates="ride", cascade="all, delete-orphan")
    parcel_bookings = relationship("ParcelBooking", back_populates="ride", cascade="all, delete-orphan")


class SeatBooking(Base):
    __tablename__ = "seat_bookings"

    id = Column(String(24), primary_key=True)
    ride_id = Column(String(36), ForeignKey("rides.id", ondelete="CASCADE"), nullable=False, index=True)
    passenger_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    passenger_name = Column(String(120), nullable=False)
    passenger_phone = Column(String(20), nullable=False)
    seats = Column(Integer, nullable=False)
    pickup_point = Column(String(160), nullable=False)
    drop_point = Column(String(160), nullable=False)
    preferred_time = Column(String(10), nullable=False)
    unit_price = Column(Integer, nullable=False)
    total_amount = Column(Integer, nullable=False)
    payment_method = Column(String(60), nullable=False, default="UPI")
    payment_status = Column(String(40), nullable=False, default="Pending")
    gateway_reference = Column(String(100), nullable=True)
    status = Column(String(24), nullable=False, default="pending", index=True)  # pending | approved | shared_vendor | rejected | completed
    vendor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    vendor_status = Column(String(24), nullable=True)  # accepted | picked_up | dropped
    vendor_settlement_to_admin = Column(Integer, nullable=False, default=0)
    admin_note = Column(Text, nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    ride = relationship("Ride", back_populates="seat_bookings")


class ParcelBooking(Base):
    __tablename__ = "parcel_bookings"

    id = Column(String(24), primary_key=True)
    ride_id = Column(String(36), ForeignKey("rides.id", ondelete="CASCADE"), nullable=False, index=True)
    passenger_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_name = Column(String(120), nullable=False)
    sender_phone = Column(String(20), nullable=False)
    receiver_name = Column(String(120), nullable=False)
    receiver_phone = Column(String(20), nullable=False)
    source = Column(String(150), nullable=False)
    destination = Column(String(150), nullable=False)
    parcel_type = Column(String(120), nullable=False)
    parcel_category = Column(String(60), nullable=False)
    weight_id = Column(String(40), nullable=False)
    weight_label = Column(String(120), nullable=False)
    probable_min = Column(Integer, nullable=False)
    probable_max = Column(Integer, nullable=False)
    final_amount = Column(Integer, nullable=False)
    status = Column(String(24), nullable=False, default="pending", index=True)  # pending | approved | in_transit | delivered | rejected
    vendor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    admin_note = Column(Text, nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    ride = relationship("Ride", back_populates="parcel_bookings")


class PhoneOtp(Base):
    __tablename__ = "phone_otps"

    phone = Column(String(20), primary_key=True)
    purpose = Column(String(24), nullable=False, default="signup")
    otp_hash = Column(String(255), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    attempts = Column(Integer, nullable=False, default=0)
    verified = Column(Boolean, nullable=False, default=False)
    verification_token = Column(String(64), nullable=True)
    last_sent_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class BackendConfig(Base):
    __tablename__ = "backend_config"

    id = Column(Integer, primary_key=True, default=1)
    booking_rules = Column(JSON, nullable=False)
    parcel_rules = Column(JSON, nullable=False)
    parcel_weights = Column(JSON, nullable=False)
    parcel_types = Column(JSON, nullable=False)
    parcel_categories = Column(JSON, nullable=False)
    alternative_travel_baseline_per_trip = Column(Integer, nullable=False, default=1150)
    route_points = Column(JSON, nullable=False, default=dict)
    rejection_reasons = Column(
        JSON,
        nullable=False,
        default=lambda: [
            "Passenger Not Reachable",
            "Duplicate Booking",
            "Travel Plan Cancelled",
            "Seats / Cab Unavailable",
            "Pickup Point Out of Route",
            "Other",
        ],
    )
    soft_update_enabled = Column(Boolean, nullable=False, default=False)
    soft_update_version_code = Column(Integer, nullable=False, default=30)
    force_update_enabled = Column(Boolean, nullable=False, default=False)
    force_update_version_code = Column(Integer, nullable=False, default=25)
    soft_update_message = Column(
        Text,
        nullable=False,
        default="A new update of DailyCab is available. Tap OK to continue.",
    )
    force_update_message = Column(
        Text,
        nullable=False,
        default="Please update the DailyCab application from the store to continue.",
    )
    version_code = Column(Integer, nullable=False, default=30)
    update_policy = Column(String(16), nullable=False, default="none")
    update_message = Column(
        Text,
        nullable=False,
        default="You need to update the DailyCab application to the latest version.",
    )
    android_store_url = Column(
        String(255),
        nullable=False,
        default="https://play.google.com/store/apps/details?id=in.co.dailycab",
    )
    ios_store_url = Column(
        String(255),
        nullable=False,
        default="https://apps.apple.com/app/dailycab",
    )
    update_url = Column(
        String(255),
        nullable=False,
        default="https://play.google.com/store/apps/details?id=in.co.dailycab",
    )
    share_app_title = Column(
        String(160),
        nullable=False,
        default="DailyCab — Daily Cab & Parcel App",
    )
    share_app_message = Column(
        Text,
        nullable=False,
        default="Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!",
    )
    share_app_url = Column(
        String(255),
        nullable=False,
        default="https://dailycab.co.in",
    )
    app_version = Column(String(32), nullable=False, default="2.0.0")
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class DevicePushToken(Base):
    __tablename__ = "device_push_tokens"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token = Column(Text, nullable=False)
    platform = Column(String(20), nullable=False, default="android")  # android | ios | expo | web
    provider = Column(String(20), nullable=False, default="fcm")      # fcm | expo | webpush
    device_label = Column(String(120), nullable=False, default="")
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    body = Column(Text, nullable=False)
    event_type = Column(String(60), nullable=False, default="general")
    reference_id = Column(String(64), nullable=True)
    data = Column(JSON, nullable=False, default=dict)
    is_read = Column(Boolean, nullable=False, default=False)
    push_status = Column(String(20), nullable=False, default="pending")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
