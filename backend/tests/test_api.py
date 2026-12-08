import os
from datetime import date, timedelta

# Use an isolated SQLite DB during pytest runs when PostgreSQL is unavailable locally
os.environ["DATABASE_URL"] = "sqlite:///./test_dailycab.db"

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402


def test_unified_auth_and_end_to_end_flows():
    with TestClient(app) as client:
        # 1. Health check
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["version"] == "2.0.0"

        # 2. Unified login (no role dropdown!) resolves Admin, Passenger, Vendor automatically
        admin_login = client.post("/api/v1/auth/login", json={"identifier": "9529657004", "password": "password123"})
        assert admin_login.status_code == 200
        assert admin_login.json()["user"]["role"] == "admin"
        admin_token = admin_login.json()["access_token"]

        pax_login = client.post("/api/v1/auth/login", json={"identifier": "9876543210", "password": "password123"})
        assert pax_login.status_code == 200
        assert pax_login.json()["user"]["role"] == "passenger"
        pax_token = pax_login.json()["access_token"]

        vendor_login = client.post("/api/v1/auth/login", json={"identifier": "9123456780", "password": "password123"})
        assert vendor_login.status_code == 200
        assert vendor_login.json()["user"]["role"] == "vendor"
        vendor_token = vendor_login.json()["access_token"]
        vendor_id = vendor_login.json()["user"]["id"]

        # 3. Admin creates a 6-seat ride
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        ride_res = client.post(
            "/api/v1/rides",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={
                "ride_date": tomorrow,
                "departure_time": "08:30",
                "source": "Shrirampur",
                "destination": "Pune",
                "vehicle_name": "Ertiga Test",
                "capacity": 6,
                "price_per_seat": 550,
                "parcel_enabled": True,
                "notes": "Express test",
            },
        )
        assert ride_res.status_code == 201
        ride_id = ride_res.json()["id"]

        # 4. Passenger books 6 seats + another 4 seats (10 seats on 6-seat vehicle -> 4 overflow)
        b1 = client.post(
            "/api/v1/bookings",
            headers={"Authorization": f"Bearer {pax_token}"},
            json={
                "ride_id": ride_id,
                "seats": 6,
                "pickup_point": "Shrirampur",
                "drop_point": "Pune",
                "preferred_time": "08:30",
                "payment_method": "UPI",
                "payment_status": "Paid",
            },
        )
        assert b1.status_code == 201

        b2 = client.post(
            "/api/v1/bookings",
            headers={"Authorization": f"Bearer {pax_token}"},
            json={
                "ride_id": ride_id,
                "seats": 4,
                "pickup_point": "Shrirampur",
                "drop_point": "Pune",
                "preferred_time": "08:30",
                "payment_method": "UPI",
                "payment_status": "Paid",
            },
        )
        assert b2.status_code == 201
        overflow_booking_id = b2.json()["id"]

        # Verify ride stats show 10 requested and 4 overflow seats
        rides_search = client.get(f"/api/v1/rides?travel_date={tomorrow}")
        assert rides_search.status_code == 200
        matching = [r for r in rides_search.json() if r["id"] == ride_id][0]
        assert matching["total_requested_seats"] == 10
        assert matching["overflow_seats"] == 4

        # 5. Admin shares the 4 overflow seats with Vendor
        share_res = client.post(
            f"/api/v1/bookings/{overflow_booking_id}/share-vendor",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"vendor_id": vendor_id, "fee_per_seat": 120},
        )
        assert share_res.status_code == 200
        assert share_res.json()["status"] == "shared_vendor"

        # 6. Vendor sees shared booking and updates status to dropped
        v_list = client.get("/api/v1/bookings", headers={"Authorization": f"Bearer {vendor_token}"})
        assert any(b["id"] == overflow_booking_id for b in v_list.json())

        v_upd = client.patch(
            f"/api/v1/bookings/{overflow_booking_id}/vendor-status",
            headers={"Authorization": f"Bearer {vendor_token}"},
            json={"vendor_status": "dropped"},
        )
        assert v_upd.status_code == 200
        assert v_upd.json()["status"] == "completed"

        # 7. Passenger books a parcel & checks analytics
        pcl_res = client.post(
            "/api/v1/parcels",
            headers={"Authorization": f"Bearer {pax_token}"},
            json={
                "ride_id": ride_id,
                "parcel_type": "Documents & Envelopes",
                "parcel_category": "Express",
                "weight_id": "w_under_1",
                "receiver_name": "Receiver Test",
                "receiver_phone": "9999988888",
            },
        )
        assert pcl_res.status_code == 201
        assert pcl_res.json()["probable_min"] == 150

        pax_ana = client.get("/api/v1/analytics/passenger", headers={"Authorization": f"Bearer {pax_token}"})
        assert pax_ana.status_code == 200
        assert pax_ana.json()["money_saved"] > 0

        v_ana = client.get("/api/v1/analytics/vendor", headers={"Authorization": f"Bearer {vendor_token}"})
        assert v_ana.status_code == 200
        assert v_ana.json()["cost_paid_to_admin"] > 0

        adm_ana = client.get("/api/v1/analytics/admin", headers={"Authorization": f"Bearer {admin_token}"})
        assert adm_ana.status_code == 200
        assert adm_ana.json()["seats_shared_with_vendors"] >= 4
