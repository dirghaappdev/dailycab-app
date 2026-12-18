-- DailyCab PostgreSQL Database Schema (PostgreSQL 15/16)
-- Supports Passenger, Admin, Vendor, and Helper unified accounts,
-- Ride posting, Overbooking & Vendor Sharing, Parcels, Backend Rules, and Analytics.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('passenger', 'admin', 'vendor', 'helper', 'superadmin');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE seat_booking_status AS ENUM ('pending', 'approved', 'shared_vendor', 'rejected', 'completed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE vendor_trip_status AS ENUM ('accepted', 'picked_up', 'dropped');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE parcel_status AS ENUM ('pending', 'approved', 'in_transit', 'delivered', 'rejected');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  role user_role NOT NULL DEFAULT 'passenger',
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL DEFAULT '',
  -- Vendor specific fields
  vehicle_name VARCHAR(120),
  vehicle_number VARCHAR(40),
  available_dates JSONB DEFAULT '[]'::jsonb,
  seat_rate_to_admin INTEGER DEFAULT 120,
  -- Helper specific fields
  assigned_hub VARCHAR(160),
  -- PIN brute-force protection
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

CREATE TABLE IF NOT EXISTS rides (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ride_date DATE NOT NULL,
  departure_time VARCHAR(10) NOT NULL,
  source VARCHAR(150) NOT NULL,
  destination VARCHAR(150) NOT NULL,
  vehicle_name VARCHAR(120) NOT NULL,
  pickup_point VARCHAR(160) NOT NULL DEFAULT '',
  drop_point VARCHAR(160) NOT NULL DEFAULT '',
  via_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  pickup_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
  drop_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  price_per_seat INTEGER NOT NULL CHECK (price_per_seat >= 0),
  parcel_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rides_date ON rides (ride_date);
CREATE INDEX IF NOT EXISTS idx_rides_route ON rides (source, destination);

CREATE TABLE IF NOT EXISTS seat_bookings (
  id VARCHAR(24) PRIMARY KEY,
  ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  passenger_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  passenger_name VARCHAR(120) NOT NULL,
  passenger_phone VARCHAR(20) NOT NULL,
  seats INTEGER NOT NULL CHECK (seats > 0),
  pickup_point VARCHAR(160) NOT NULL,
  drop_point VARCHAR(160) NOT NULL,
  preferred_time VARCHAR(10) NOT NULL,
  unit_price INTEGER NOT NULL,
  total_amount INTEGER NOT NULL,
  payment_method VARCHAR(60) NOT NULL DEFAULT 'UPI',
  payment_status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  gateway_reference VARCHAR(100),
  status seat_booking_status NOT NULL DEFAULT 'pending',
  vendor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  vendor_status vendor_trip_status,
  vendor_settlement_to_admin INTEGER NOT NULL DEFAULT 0,
  admin_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seat_bookings_ride ON seat_bookings (ride_id);
CREATE INDEX IF NOT EXISTS idx_seat_bookings_passenger ON seat_bookings (passenger_id);
CREATE INDEX IF NOT EXISTS idx_seat_bookings_vendor ON seat_bookings (vendor_id);
CREATE INDEX IF NOT EXISTS idx_seat_bookings_status ON seat_bookings (status);

CREATE TABLE IF NOT EXISTS parcel_bookings (
  id VARCHAR(24) PRIMARY KEY,
  ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  passenger_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_name VARCHAR(120) NOT NULL,
  sender_phone VARCHAR(20) NOT NULL,
  receiver_name VARCHAR(120) NOT NULL,
  receiver_phone VARCHAR(20) NOT NULL,
  source VARCHAR(150) NOT NULL,
  destination VARCHAR(150) NOT NULL,
  parcel_type VARCHAR(120) NOT NULL,
  parcel_category VARCHAR(60) NOT NULL,
  weight_id VARCHAR(40) NOT NULL,
  weight_label VARCHAR(120) NOT NULL,
  probable_min INTEGER NOT NULL,
  probable_max INTEGER NOT NULL,
  final_amount INTEGER NOT NULL,
  status parcel_status NOT NULL DEFAULT 'pending',
  vendor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  admin_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_parcel_bookings_ride ON parcel_bookings (ride_id);
CREATE INDEX IF NOT EXISTS idx_parcel_bookings_passenger ON parcel_bookings (passenger_id);

CREATE TABLE IF NOT EXISTS backend_config (
  id INTEGER PRIMARY KEY DEFAULT 1,
  booking_rules JSONB NOT NULL,
  parcel_rules JSONB NOT NULL,
  parcel_weights JSONB NOT NULL,
  parcel_types JSONB NOT NULL,
  parcel_categories JSONB NOT NULL,
  alternative_travel_baseline_per_trip INTEGER NOT NULL DEFAULT 1150,
  route_points JSONB NOT NULL DEFAULT '{}'::jsonb,
  rejection_reasons JSONB NOT NULL DEFAULT '["Passenger Not Reachable","Duplicate Booking","Travel Plan Cancelled","Seats / Cab Unavailable","Pickup Point Out of Route","Other"]'::jsonb,
  soft_update_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  soft_update_version_code INTEGER NOT NULL DEFAULT 30,
  force_update_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  force_update_version_code INTEGER NOT NULL DEFAULT 25,
  soft_update_message TEXT NOT NULL DEFAULT 'A new update of DailyCab is available. Tap OK to continue.',
  force_update_message TEXT NOT NULL DEFAULT 'Please update the DailyCab application from the store to continue.',
  version_code INTEGER NOT NULL DEFAULT 30,
  update_policy VARCHAR(16) NOT NULL DEFAULT 'none',
  update_message TEXT NOT NULL DEFAULT 'You need to update the DailyCab application to the latest version.',
  android_store_url VARCHAR(255) NOT NULL DEFAULT 'https://play.google.com/store/apps/details?id=in.co.dailycab',
  ios_store_url VARCHAR(255) NOT NULL DEFAULT 'https://apps.apple.com/app/dailycab',
  update_url VARCHAR(255) NOT NULL DEFAULT 'https://play.google.com/store/apps/details?id=in.co.dailycab',
  share_app_title VARCHAR(160) NOT NULL DEFAULT 'DailyCab — Daily Cab & Parcel App',
  share_app_message TEXT NOT NULL DEFAULT 'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!',
  share_app_url VARCHAR(255) NOT NULL DEFAULT 'https://dailycab.co.in',
  app_version VARCHAR(32) NOT NULL DEFAULT '2.0.0',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS phone_otps (
  phone VARCHAR(20) PRIMARY KEY,
  purpose VARCHAR(24) NOT NULL DEFAULT 'signup',
  otp_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  verification_token VARCHAR(64),
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE phone_otps
  ADD COLUMN IF NOT EXISTS purpose VARCHAR(24) NOT NULL DEFAULT 'signup';
