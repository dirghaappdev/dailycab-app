from datetime import date, datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, model_validator


# ---------- Auth & Users ----------
class CheckPhoneRequest(BaseModel):
    phone: str = Field(pattern=r"^\d{10}$", description="10-digit mobile number")


class SendOtpRequest(BaseModel):
    phone: str = Field(pattern=r"^\d{10}$", description="10-digit mobile number")
    purpose: str = Field(default="signup", pattern="^(signup|forgot_pin)$")


class VerifyOtpRequest(BaseModel):
    phone: str = Field(pattern=r"^\d{10}$", description="10-digit mobile number")
    otp: str = Field(pattern=r"^\d{6}$", description="6-digit OTP")


class RegisterRequest(BaseModel):
    # Public registration ALWAYS creates a passenger; roles are assigned manually by Super Admin / Admin.
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(pattern=r"^\d{10}$", description="10-digit mobile number")
    email: str = Field(min_length=5, max_length=160)
    city: str = Field(default="")
    pin: str = Field(pattern=r"^\d{6}$", description="6-digit numeric PIN")
    verification_token: str = Field(min_length=8, description="Verified mobile OTP token")


class AdminCreateUserRequest(BaseModel):
    role: str = Field(default="passenger", pattern="^(passenger|vendor|helper|admin)$")
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(pattern=r"^\d{10}$", description="10-digit mobile number")
    email: str = Field(min_length=5, max_length=160)
    city: str = Field(default="")
    pin: str = Field(pattern=r"^\d{6}$", description="6-digit numeric PIN")
    vehicle_name: Optional[str] = None
    vehicle_number: Optional[str] = None
    assigned_hub: Optional[str] = None


class AssignUserRoleRequest(BaseModel):
    role: str = Field(pattern="^(passenger|vendor|helper|admin)$")
    vehicle_name: Optional[str] = None
    vehicle_number: Optional[str] = None
    assigned_hub: Optional[str] = None
    is_active: Optional[bool] = None


class ResetUserPinRequest(BaseModel):
    new_pin: str = Field(pattern=r"^\d{6}$", description="New 6-digit numeric PIN")


class ChangePinRequest(BaseModel):
    current_pin: str = Field(pattern=r"^\d{6}$", description="Current 6-digit numeric PIN")
    new_pin: str = Field(pattern=r"^\d{6}$", description="New 6-digit numeric PIN")


class ForgotPinResetRequest(BaseModel):
    phone: str = Field(pattern=r"^\d{10}$", description="10-digit mobile number")
    verification_token: str = Field(min_length=8, description="Verified Forgot PIN OTP token")
    new_pin: str = Field(pattern=r"^\d{6}$", description="New 6-digit numeric PIN")


class LoginRequest(BaseModel):
    # Strictly NO role dropdown / role parameter on login!
    identifier: str = Field(min_length=3, max_length=160, description="Phone number or email")
    pin: str = Field(pattern=r"^\d{6}$", description="6-digit numeric PIN")


class UserOut(BaseModel):
    id: str
    role: str
    name: str
    phone: str
    email: str
    city: str
    vehicle_name: Optional[str] = None
    vehicle_number: Optional[str] = None
    available_dates: List[str] = []
    seat_rate_to_admin: int = 120
    assigned_hub: Optional[str] = None
    is_active: bool = True

    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    city: Optional[str] = None
    vehicle_name: Optional[str] = None
    vehicle_number: Optional[str] = None
    available_dates: Optional[List[str]] = None
    assigned_hub: Optional[str] = None


# ---------- Rides ----------
class RideCreateRequest(BaseModel):
    ride_date: date
    departure_time: str
    source: str
    destination: str
    pickup_point: str = ""
    drop_point: str = ""
    via_points: List[str] = Field(default_factory=list)
    pickup_spots: List[str] = Field(default_factory=list)
    drop_spots: List[str] = Field(default_factory=list)
    vehicle_name: str
    capacity: int = Field(gt=0, le=50)
    price_per_seat: int = Field(ge=50)
    parcel_enabled: bool = True
    notes: str = ""


class RideOut(BaseModel):
    id: str
    admin_id: str
    ride_date: date
    departure_time: str
    source: str
    destination: str
    pickup_point: str = ""
    drop_point: str = ""
    via_points: List[str] = Field(default_factory=list)
    pickup_spots: List[str] = Field(default_factory=list)
    drop_spots: List[str] = Field(default_factory=list)
    vehicle_name: str
    capacity: int
    price_per_seat: int
    parcel_enabled: bool
    notes: str
    total_requested_seats: int = 0
    approved_primary_seats: int = 0
    vendor_shared_seats: int = 0
    overflow_seats: int = 0
    remaining_primary_seats: int = 0


# ---------- Seat Bookings ----------
class SeatBookingCreateRequest(BaseModel):
    ride_id: str
    seats: int = Field(gt=0, le=20)
    pickup_point: str
    drop_point: str
    preferred_time: str
    passenger_phone: Optional[str] = None
    payment_method: str = "UPI"
    payment_status: str = "Paid"


class SeatBookingOut(BaseModel):
    id: str
    ride_id: str
    passenger_id: str
    passenger_name: str
    passenger_phone: str
    seats: int
    pickup_point: str
    drop_point: str
    preferred_time: str
    unit_price: int
    total_amount: int
    payment_method: str
    payment_status: str
    gateway_reference: Optional[str] = None
    status: str
    vendor_id: Optional[str] = None
    vendor_name: Optional[str] = None
    vendor_vehicle: Optional[str] = None
    vendor_phone: Optional[str] = None
    vendor_status: Optional[str] = None
    vendor_settlement_to_admin: int = 0
    admin_note: str = ""
    ride_date: Optional[date] = None
    ride_source: Optional[str] = None
    ride_destination: Optional[str] = None
    ride_vehicle: Optional[str] = None
    created_at: Optional[datetime] = None


class AdminSeatDecisionRequest(BaseModel):
    status: str = Field(pattern="^(approved|rejected|completed)$")
    admin_note: Optional[str] = None

    @model_validator(mode="after")
    def require_reason_on_reject(self):
        if self.status == "rejected" and not (self.admin_note or "").strip():
            raise ValueError("Rejection reason (admin_note) is required when rejecting a booking.")
        return self


class ShareToVendorRequest(BaseModel):
    vendor_id: str
    fee_per_seat: int = Field(ge=0)
    admin_note: Optional[str] = None


class VendorStatusUpdateRequest(BaseModel):
    vendor_status: str = Field(pattern="^(accepted|picked_up|dropped)$")


# ---------- Parcels ----------
class ParcelBookingCreateRequest(BaseModel):
    ride_id: str
    parcel_type: str
    parcel_category: str
    weight_id: str
    receiver_name: str
    receiver_phone: str


class ParcelStatusUpdateRequest(BaseModel):
    status: str = Field(pattern="^(approved|in_transit|delivered|rejected)$")
    final_amount: Optional[int] = None
    admin_note: Optional[str] = None

    @model_validator(mode="after")
    def require_reason_on_reject(self):
        if self.status == "rejected" and not (self.admin_note or "").strip():
            raise ValueError("Rejection reason (admin_note) is required when rejecting a parcel.")
        return self


class ParcelBookingOut(BaseModel):
    id: str
    ride_id: str
    passenger_id: str
    sender_name: str
    sender_phone: str
    receiver_name: str
    receiver_phone: str
    source: str
    destination: str
    parcel_type: str
    parcel_category: str
    weight_id: str
    weight_label: str
    probable_min: int
    probable_max: int
    final_amount: int
    status: str
    admin_note: str
    created_at: Optional[datetime] = None


# ---------- Backend Rules & Config ----------
class BackendConfigOut(BaseModel):
    booking_rules: List[str]
    parcel_rules: List[str]
    parcel_weights: List[Dict[str, Any]]
    parcel_types: List[str]
    parcel_categories: List[Dict[str, Any]]
    alternative_travel_baseline_per_trip: int
    route_points: Dict[str, List[str]] = Field(default_factory=dict)
    rejection_reasons: List[str] = Field(default_factory=list)
    soft_update_enabled: bool = False
    soft_update_version_code: int = 30
    force_update_enabled: bool = False
    force_update_version_code: int = 25
    soft_update_message: str = "A new update of DailyCab is available. Tap OK to continue."
    force_update_message: str = "Please update the DailyCab application from the store to continue."
    version_code: int = 30
    update_policy: str = "none"
    update_message: str = "You need to update the DailyCab application to the latest version."
    android_store_url: str = "https://play.google.com/store/apps/details?id=in.co.dailycab"
    ios_store_url: str = "https://apps.apple.com/app/dailycab"
    update_url: str = "https://play.google.com/store/apps/details?id=in.co.dailycab"
    share_app_title: str = "DailyCab — Daily Cab & Parcel App"
    share_app_message: str = "Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!"
    share_app_url: str = "https://dailycab.co.in"
    app_version: str


class BackendConfigUpdateRequest(BaseModel):
    booking_rules: List[str]
    parcel_rules: List[str]
    parcel_weights: List[Dict[str, Any]]
    alternative_travel_baseline_per_trip: Optional[int] = None
    route_points: Optional[Dict[str, List[str]]] = None
    rejection_reasons: Optional[List[str]] = None
    soft_update_enabled: Optional[bool] = None
    soft_update_version_code: Optional[int] = Field(default=None, ge=1)
    force_update_enabled: Optional[bool] = None
    force_update_version_code: Optional[int] = Field(default=None, ge=1)
    soft_update_message: Optional[str] = None
    force_update_message: Optional[str] = None
    version_code: Optional[int] = Field(default=None, ge=1)
    update_policy: Optional[str] = Field(default=None, pattern="^(none|soft|force)$")
    update_message: Optional[str] = None
    android_store_url: Optional[str] = None
    ios_store_url: Optional[str] = None
    update_url: Optional[str] = None
    share_app_title: Optional[str] = None
    share_app_message: Optional[str] = None
    share_app_url: Optional[str] = None


class AppSplashConfigOut(BaseModel):
    ok: bool = True
    client_version_code: Optional[int] = None
    version_code: int
    soft_update_enabled: bool
    soft_update_version_code: int
    force_update_enabled: bool
    force_update_version_code: int
    platform: str = "android"
    update_policy: str
    update_type: str  # none | soft | force
    soft_update: bool
    force_update: bool
    update_message: str
    soft_update_message: str
    force_update_message: str
    android_store_url: str
    ios_store_url: str
    store_url: str
    update_url: str
    share_app_title: str = "DailyCab — Daily Cab & Parcel App"
    share_app_message: str = "Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!"
    share_app_url: str = "https://dailycab.co.in"
    rejection_reasons: List[str] = Field(default_factory=list)
    booking_rules: List[str] = Field(default_factory=list)
    parcel_rules: List[str] = Field(default_factory=list)
    route_points: Dict[str, List[str]] = Field(default_factory=dict)


# ---------- Analytics ----------
class PassengerAnalyticsOut(BaseModel):
    times_traveled: int
    seats_booked: int
    parcels_sent: int
    total_spent: int
    baseline_cost: int
    money_saved: int
    approx_km_traveled: int
    co2_saved_kg: int


class VendorAnalyticsOut(BaseModel):
    seats_transported: int
    shared_bookings_count: int
    gross_fare: int
    cost_paid_to_admin: int
    net_earnings: int


class AdminAnalyticsOut(BaseModel):
    people_transported: int
    parcels_transported: int
    seats_shared_with_vendors: int
    direct_seat_revenue: int
    parcel_revenue: int
    vendor_settlement_earnings: int
    total_earnings: int
    pending_seat_requests: int
    pending_parcel_requests: int
