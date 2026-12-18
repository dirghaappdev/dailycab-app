from datetime import date, timedelta
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_password_hash
from app.db.models import BackendConfig, ParcelBooking, Ride, SeatBooking, User


def seed_database(db: Session) -> None:
    """Seed initial demo accounts, backend rules, rides (including 10-on-6 overflow), and parcels."""
    if not db.query(BackendConfig).filter(BackendConfig.id == 1).first():
        db.add(
            BackendConfig(
                id=1,
                booking_rules=[
                    "Arrive at your selected pickup point at least 10 minutes before scheduled departure.",
                    "Free cancellation up to 4 hours before departure; 25% fee applies within 4 hours.",
                    "Each seat includes 1 cabin bag (up to 10 kg) and 1 small backpack.",
                    "If bookings exceed vehicle capacity, DailyCab may assign a verified partner cab at the same fare.",
                    "Final seat confirmation is verified by our dispatch admin via phone or WhatsApp.",
                ],
                parcel_rules=[
                    "All parcels must be sealed and labeled with receiver name and active mobile number.",
                    "Prohibited items: cash, jewelry, flammable goods, alcohol, illegal or hazardous materials.",
                    "Probable price range depends on exact weight and dimensions verified at pickup.",
                    "Receiver must verify OTP/ID at the destination drop hub or handover point.",
                    "Same-day express transit depends on cab departure slot and admin confirmation.",
                ],
                parcel_weights=[
                    {"id": "w_under_1", "label": "Under 1 kg (Envelope / Small)", "minPrice": 120, "maxPrice": 180},
                    {"id": "w_1_5", "label": "1 - 5 kg (Standard Box / Bag)", "minPrice": 200, "maxPrice": 320},
                    {"id": "w_5_15", "label": "5 - 15 kg (Medium Carton)", "minPrice": 350, "maxPrice": 550},
                    {"id": "w_15_30", "label": "15 - 30 kg (Heavy / Bulk)", "minPrice": 600, "maxPrice": 900},
                ],
                parcel_types=[
                    "Documents & Envelopes",
                    "Medicines & Healthcare",
                    "Electronics & Gadgets",
                    "Home Food / Tiffin",
                    "Clothing & Personal Bag",
                    "Auto / Hardware Spare Parts",
                ],
                parcel_categories=[
                    {"id": "Standard", "label": "Standard Transit", "multiplier": 1.0},
                    {"id": "Express", "label": "Express Same-Day", "multiplier": 1.25},
                    {"id": "Fragile", "label": "Fragile Care", "multiplier": 1.3},
                    {"id": "Perishable", "label": "Perishable / Food", "multiplier": 1.15},
                ],
                alternative_travel_baseline_per_trip=1150,
                route_points={
                    "Shrirampur": ["Shrirampur Bus Stand", "Belapur Road Corner", "Gondhavani Phata", "Wardha Nagar Chowk", "Shrirampur Railway Station Gate"],
                    "Sangamner": ["Sangamner Bus Stand", "Malpani Lawn Highway", "Nashik Phata Bypass", "Chandanapuri Ghat"],
                    "Rahuri": ["Rahuri Bus Stand", "MPKV University Gate", "Rahuri Factory"],
                    "Ahilyanagar": ["Ahilyanagar Maliwada Stand", "Tarakpur Bus Stand", "Savedi Premdan Chowk", "MIDC Bypass"],
                    "Alephata": ["Alephata Chowk", "Pune-Nashik Highway Bypass", "Otur Phata"],
                    "Pune (Wakad / Hinjawadi)": ["Wakad Flyover Bridge", "Hinjawadi Phase 1 Circle", "Bhumkar Chowk", "Balewadi High Street"],
                    "Pune (Shivajinagar)": ["Shivajinagar Bus Stand", "Sancheti Chowk", "Swargate Stand", "Sangamwadi Parking"],
                    "Pune Airport (Lohegaon)": ["Pune Airport Arrival Gate 1", "Viman Nagar Phoenix Mall", "Kharadi Bypass", "Yerwada Chowk"],
                },
                rejection_reasons=[
                    "Passenger Not Reachable",
                    "Duplicate Booking",
                    "Travel Plan Cancelled",
                    "Seats / Cab Unavailable",
                    "Pickup Point Out of Route",
                    "Other",
                ],
                soft_update_enabled=False,
                soft_update_version_code=30,
                force_update_enabled=False,
                force_update_version_code=25,
                soft_update_message="A new update of DailyCab is available. Tap OK to continue.",
                force_update_message="Please update the DailyCab application from the store to continue.",
                version_code=30,
                update_policy="none",
                update_message="You need to update the DailyCab application to the latest version.",
                android_store_url="https://play.google.com/store/apps/details?id=in.co.dailycab",
                ios_store_url="https://apps.apple.com/app/dailycab",
                update_url="https://play.google.com/store/apps/details?id=in.co.dailycab",
                share_app_title="DailyCab — Daily Cab & Parcel App",
                share_app_message="Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!",
                share_app_url="https://dailycab.co.in",
                app_version=settings.APP_VERSION,
            )
        )

    # Option 1: Ensure single Super Admin exists from environment config
    if not db.query(User).filter(User.role == "superadmin").first():
        db.add(
            User(
                id="usr_superadmin_1",
                role="superadmin",
                name=settings.SUPERADMIN_NAME,
                phone=settings.SUPERADMIN_PHONE,
                email=settings.SUPERADMIN_EMAIL.strip().lower(),
                password_hash=get_password_hash(settings.SUPERADMIN_PIN),
                city=settings.SUPERADMIN_CITY,
            )
        )
        db.flush()

    if db.query(User).filter(User.role != "superadmin").count() > 0:
        db.commit()
        return

    today = date.today()
    tomorrow = today + timedelta(days=1)
    day_after = today + timedelta(days=2)
    prev_day = today - timedelta(days=2)
    pw_hash = get_password_hash("123456")

    admin = User(
        id="usr_admin_1",
        role="admin",
        name="Rajesh Deshmukh",
        phone="9529657004",
        email="admin@dailycab.co.in",
        password_hash=pw_hash,
        city="Shrirampur",
    )
    pax1 = User(
        id="usr_pax_1",
        role="passenger",
        name="Aarav Kulkarni",
        phone="9876543210",
        email="passenger@dailycab.co.in",
        password_hash=pw_hash,
        city="Shrirampur",
    )
    pax2 = User(
        id="usr_pax_2",
        role="passenger",
        name="Sneha Patil",
        phone="9822112233",
        email="sneha@dailycab.co.in",
        password_hash=pw_hash,
        city="Sangamner",
    )
    pax3 = User(
        id="usr_pax_3",
        role="passenger",
        name="Omkar Shinde",
        phone="9765432109",
        email="omkar@dailycab.co.in",
        password_hash=pw_hash,
        city="Pune",
    )
    vendor1 = User(
        id="usr_vendor_1",
        role="vendor",
        name="Vikram Travels (Suresh)",
        phone="9123456780",
        email="vendor@dailycab.co.in",
        password_hash=pw_hash,
        city="Sangamner",
        vehicle_name="Maruti Ertiga AC",
        vehicle_number="MH 17 CD 4589",
        available_dates=[today.isoformat(), tomorrow.isoformat(), day_after.isoformat()],
        seat_rate_to_admin=120,
    )
    vendor2 = User(
        id="usr_vendor_2",
        role="vendor",
        name="Sai Krupa Fleet (Mahesh)",
        phone="9011223344",
        email="saikrupa@dailycab.co.in",
        password_hash=pw_hash,
        city="Shrirampur",
        vehicle_name="Toyota Innova Crysta",
        vehicle_number="MH 17 XY 9012",
        available_dates=[today.isoformat(), tomorrow.isoformat()],
        seat_rate_to_admin=150,
    )
    helper1 = User(
        id="usr_helper_1",
        role="helper",
        name="Kiran Jadhav",
        phone="9988776655",
        email="helper@dailycab.co.in",
        password_hash=pw_hash,
        city="Shrirampur",
        assigned_hub="Shrirampur Bus Stand Hub",
    )

    db.add_all([admin, pax1, pax2, pax3, vendor1, vendor2, helper1])
    db.flush()

    ride_101 = Ride(
        id="ride_101",
        admin_id=admin.id,
        ride_date=tomorrow,
        departure_time="06:30",
        source="Shrirampur",
        destination="Pune (Shivajinagar)",
        vehicle_name="Maruti Ertiga AC",
        capacity=6,
        price_per_seat=550,
        parcel_enabled=True,
        notes="Via Sangamner & Alephata Highway. AC comfort.",
    )
    ride_102 = Ride(
        id="ride_102",
        admin_id=admin.id,
        ride_date=today,
        departure_time="14:00",
        source="Shrirampur",
        destination="Pune Airport (Lohegaon)",
        vehicle_name="Toyota Innova Crysta",
        capacity=6,
        price_per_seat=650,
        parcel_enabled=True,
        notes="Direct airport corridor via Sangamner.",
    )
    ride_103 = Ride(
        id="ride_103",
        admin_id=admin.id,
        ride_date=day_after,
        departure_time="07:00",
        source="Pune (Wakad / Hinjawadi)",
        destination="Shrirampur",
        vehicle_name="Swift Dzire AC",
        capacity=4,
        price_per_seat=580,
        parcel_enabled=True,
        notes="Morning return express via Nashik Phata & Sangamner.",
    )
    ride_104 = Ride(
        id="ride_104",
        admin_id=admin.id,
        ride_date=tomorrow,
        departure_time="17:30",
        source="Ahilyanagar",
        destination="Pune (Shivajinagar)",
        vehicle_name="Maruti Ertiga AC",
        capacity=6,
        price_per_seat=450,
        parcel_enabled=True,
        notes="Evening express via Shikrapur.",
    )
    ride_105 = Ride(
        id="ride_105",
        admin_id=admin.id,
        ride_date=prev_day,
        departure_time="06:00",
        source="Shrirampur",
        destination="Pune (Shivajinagar)",
        vehicle_name="Maruti Ertiga AC",
        capacity=6,
        price_per_seat=550,
        parcel_enabled=True,
        notes="Completed scheduled trip.",
    )
    db.add_all([ride_101, ride_102, ride_103, ride_104, ride_105])
    db.flush()

    # 10 requested seats on 6-seat ride_101 -> 4 overflow seats ready to share with vendor!
    db.add_all(
        [
            SeatBooking(
                id="BK-9011",
                ride_id=ride_101.id,
                passenger_id=pax1.id,
                passenger_name=pax1.name,
                passenger_phone=pax1.phone,
                seats=4,
                pickup_point="Shrirampur Bus Stand",
                drop_point="Shivajinagar",
                preferred_time="06:30",
                unit_price=550,
                total_amount=2200,
                payment_method="UPI (GPay)",
                payment_status="Paid",
                status="approved",
                admin_note="Confirmed on primary Ertiga.",
            ),
            SeatBooking(
                id="BK-9012",
                ride_id=ride_101.id,
                passenger_id=pax2.id,
                passenger_name=pax2.name,
                passenger_phone=pax2.phone,
                seats=2,
                pickup_point="Sangamner Bypass",
                drop_point="Viman Nagar",
                preferred_time="07:15",
                unit_price=550,
                total_amount=1100,
                payment_method="PhonePe",
                payment_status="Paid",
                status="approved",
                admin_note="Seats 5 & 6 assigned.",
            ),
            SeatBooking(
                id="BK-9013",
                ride_id=ride_101.id,
                passenger_id=pax3.id,
                passenger_name=pax3.name,
                passenger_phone=pax3.phone,
                seats=4,
                pickup_point="Shrirampur Railway Gate",
                drop_point="Pune Station",
                preferred_time="06:30",
                unit_price=550,
                total_amount=2200,
                payment_method="Pay via Gateway",
                payment_status="Paid",
                status="pending",
                admin_note="Overflow (+4 seats beyond 6-seat capacity). Ready to share with vendor.",
            ),
            SeatBooking(
                id="BK-9008",
                ride_id=ride_102.id,
                passenger_id=pax1.id,
                passenger_name=pax1.name,
                passenger_phone=pax1.phone,
                seats=2,
                pickup_point="Shrirampur",
                drop_point="Pune Airport",
                preferred_time="14:00",
                unit_price=650,
                total_amount=1300,
                payment_method="UPI (GPay)",
                payment_status="Paid",
                status="shared_vendor",
                vendor_id=vendor1.id,
                vendor_status="accepted",
                vendor_settlement_to_admin=240,
                admin_note="Shared with Vikram Travels after availability confirmation.",
            ),
            SeatBooking(
                id="BK-8990",
                ride_id=ride_105.id,
                passenger_id=pax1.id,
                passenger_name=pax1.name,
                passenger_phone=pax1.phone,
                seats=2,
                pickup_point="Shrirampur",
                drop_point="Pune (Shivajinagar)",
                preferred_time="06:00",
                unit_price=550,
                total_amount=1100,
                payment_method="UPI",
                payment_status="Paid",
                status="completed",
                vendor_id=vendor1.id,
                vendor_status="dropped",
                vendor_settlement_to_admin=240,
                admin_note="Completed smoothly.",
            ),
        ]
    )

    db.add_all(
        [
            ParcelBooking(
                id="PCL-4011",
                ride_id=ride_102.id,
                passenger_id=pax1.id,
                sender_name=pax1.name,
                sender_phone=pax1.phone,
                receiver_name="Rohan Joshi",
                receiver_phone="9890011223",
                source="Shrirampur",
                destination="Pune Airport (Lohegaon)",
                parcel_type="Documents & Envelopes",
                parcel_category="Express",
                weight_id="w_under_1",
                weight_label="Under 1 kg (Envelope / Small)",
                probable_min=150,
                probable_max=225,
                final_amount=180,
                status="approved",
                admin_note="Hand over at Shrirampur stand before 1:45 PM.",
            ),
            ParcelBooking(
                id="PCL-4004",
                ride_id=ride_105.id,
                passenger_id=pax1.id,
                sender_name=pax1.name,
                sender_phone=pax1.phone,
                receiver_name="Meera Kulkarni",
                receiver_phone="9823098230",
                source="Shrirampur",
                destination="Pune (Shivajinagar)",
                parcel_type="Home Food / Tiffin",
                parcel_category="Perishable",
                weight_id="w_1_5",
                weight_label="1 - 5 kg (Standard Box / Bag)",
                probable_min=230,
                probable_max=368,
                final_amount=280,
                status="delivered",
                admin_note="Delivered to receiver.",
            ),
        ]
    )

    db.commit()
