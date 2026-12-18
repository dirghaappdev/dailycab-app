-- ============================================================================
-- DailyCab Supabase PostgreSQL Schema & Secure RPCs
-- Run this entire script once inside Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Core Tables (Text IDs match DailyCab portal & FastAPI formats cleanly)
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'passenger' CHECK (role IN ('passenger', 'admin', 'vendor', 'helper', 'superadmin')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  vehicle_name TEXT,
  vehicle_number TEXT,
  available_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  seat_rate_to_admin INTEGER NOT NULL DEFAULT 120,
  assigned_hub TEXT,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD')
);

CREATE INDEX IF NOT EXISTS idx_dc_users_phone ON public.users (phone);
CREATE INDEX IF NOT EXISTS idx_dc_users_email ON public.users (lower(email));
CREATE INDEX IF NOT EXISTS idx_dc_users_role ON public.users (role);

CREATE TABLE IF NOT EXISTS public.phone_otps (
  phone TEXT PRIMARY KEY,
  purpose TEXT NOT NULL DEFAULT 'signup',
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  verification_token TEXT,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.phone_otps
  ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'signup';

CREATE TABLE IF NOT EXISTS public.rides (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  date TEXT NOT NULL,
  departure_time TEXT NOT NULL,
  source TEXT NOT NULL,
  destination TEXT NOT NULL,
  vehicle_name TEXT NOT NULL,
  pickup_point TEXT NOT NULL DEFAULT '',
  drop_point TEXT NOT NULL DEFAULT '',
  via_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  pickup_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
  drop_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
  capacity INTEGER NOT NULL CHECK (capacity >= 1),
  price_per_seat INTEGER NOT NULL CHECK (price_per_seat >= 0),
  parcel_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS pickup_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS drop_spots JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_dc_rides_date ON public.rides (date);
CREATE INDEX IF NOT EXISTS idx_dc_rides_admin_id ON public.rides (admin_id);

CREATE TABLE IF NOT EXISTS public.seat_bookings (
  id TEXT PRIMARY KEY,
  ride_id TEXT NOT NULL,
  passenger_id TEXT NOT NULL,
  passenger_name TEXT NOT NULL,
  passenger_phone TEXT NOT NULL,
  seats INTEGER NOT NULL CHECK (seats >= 1),
  pickup_point TEXT NOT NULL DEFAULT '',
  drop_point TEXT NOT NULL DEFAULT '',
  preferred_time TEXT NOT NULL DEFAULT '',
  unit_price INTEGER NOT NULL DEFAULT 0,
  total_amount INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'UPI',
  payment_status TEXT NOT NULL DEFAULT 'Paid',
  gateway_reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  vendor_id TEXT,
  vendor_status TEXT,
  vendor_settlement_to_admin INTEGER NOT NULL DEFAULT 0,
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_dc_seat_bookings_ride_id ON public.seat_bookings (ride_id);
CREATE INDEX IF NOT EXISTS idx_dc_seat_bookings_passenger_id ON public.seat_bookings (passenger_id);

CREATE TABLE IF NOT EXISTS public.parcel_bookings (
  id TEXT PRIMARY KEY,
  ride_id TEXT NOT NULL,
  passenger_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_phone TEXT NOT NULL,
  receiver_name TEXT NOT NULL,
  receiver_phone TEXT NOT NULL,
  source TEXT NOT NULL,
  destination TEXT NOT NULL,
  parcel_type TEXT NOT NULL,
  parcel_category TEXT NOT NULL,
  weight_id TEXT NOT NULL,
  weight_label TEXT NOT NULL,
  probable_min INTEGER NOT NULL DEFAULT 0,
  probable_max INTEGER NOT NULL DEFAULT 0,
  final_amount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  vendor_id TEXT,
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_dc_parcel_bookings_ride_id ON public.parcel_bookings (ride_id);
CREATE INDEX IF NOT EXISTS idx_dc_parcel_bookings_passenger_id ON public.parcel_bookings (passenger_id);

CREATE TABLE IF NOT EXISTS public.backend_config (
  id INTEGER PRIMARY KEY DEFAULT 1,
  booking_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  parcel_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  parcel_weights JSONB NOT NULL DEFAULT '[]'::jsonb,
  parcel_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  parcel_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  alternative_travel_baseline_per_trip INTEGER NOT NULL DEFAULT 1150,
  popular_cities JSONB NOT NULL DEFAULT '[]'::jsonb,
  route_points JSONB NOT NULL DEFAULT '{}'::jsonb,
  rejection_reasons JSONB NOT NULL DEFAULT '["Passenger Not Reachable","Duplicate Booking","Travel Plan Cancelled","Seats / Cab Unavailable","Pickup Point Out of Route","Other"]'::jsonb,
  soft_update_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  soft_update_version_code INTEGER NOT NULL DEFAULT 30,
  force_update_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  force_update_version_code INTEGER NOT NULL DEFAULT 25,
  soft_update_message TEXT NOT NULL DEFAULT 'A new update of DailyCab is available. Tap OK to continue.',
  force_update_message TEXT NOT NULL DEFAULT 'Please update the DailyCab application from the store to continue.',
  version_code INTEGER NOT NULL DEFAULT 30,
  update_policy TEXT NOT NULL DEFAULT 'none',
  update_message TEXT NOT NULL DEFAULT 'You need to update the DailyCab application to the latest version.',
  android_store_url TEXT NOT NULL DEFAULT 'https://play.google.com/store/apps/details?id=in.co.dailycab',
  ios_store_url TEXT NOT NULL DEFAULT 'https://apps.apple.com/app/dailycab',
  update_url TEXT NOT NULL DEFAULT 'https://play.google.com/store/apps/details?id=in.co.dailycab',
  share_app_title TEXT NOT NULL DEFAULT 'DailyCab — Daily Cab & Parcel App',
  share_app_message TEXT NOT NULL DEFAULT 'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!',
  share_app_url TEXT NOT NULL DEFAULT 'https://dailycab.co.in',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.backend_config
  ADD COLUMN IF NOT EXISTS rejection_reasons JSONB NOT NULL DEFAULT '["Passenger Not Reachable","Duplicate Booking","Travel Plan Cancelled","Seats / Cab Unavailable","Pickup Point Out of Route","Other"]'::jsonb,
  ADD COLUMN IF NOT EXISTS soft_update_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS soft_update_version_code INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS force_update_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS force_update_version_code INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS soft_update_message TEXT NOT NULL DEFAULT 'A new update of DailyCab is available. Tap OK to continue.',
  ADD COLUMN IF NOT EXISTS force_update_message TEXT NOT NULL DEFAULT 'Please update the DailyCab application from the store to continue.',
  ADD COLUMN IF NOT EXISTS version_code INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS update_policy TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS update_message TEXT NOT NULL DEFAULT 'You need to update the DailyCab application to the latest version.',
  ADD COLUMN IF NOT EXISTS android_store_url TEXT NOT NULL DEFAULT 'https://play.google.com/store/apps/details?id=in.co.dailycab',
  ADD COLUMN IF NOT EXISTS ios_store_url TEXT NOT NULL DEFAULT 'https://apps.apple.com/app/dailycab',
  ADD COLUMN IF NOT EXISTS update_url TEXT NOT NULL DEFAULT 'https://play.google.com/store/apps/details?id=in.co.dailycab',
  ADD COLUMN IF NOT EXISTS share_app_title TEXT NOT NULL DEFAULT 'DailyCab — Daily Cab & Parcel App',
  ADD COLUMN IF NOT EXISTS share_app_message TEXT NOT NULL DEFAULT 'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!',
  ADD COLUMN IF NOT EXISTS share_app_url TEXT NOT NULL DEFAULT 'https://dailycab.co.in';

CREATE TABLE IF NOT EXISTS public.route_points (
  id TEXT PRIMARY KEY,
  city TEXT NOT NULL,
  point_name TEXT NOT NULL,
  point_type TEXT NOT NULL DEFAULT 'both' CHECK (point_type IN ('both', 'pickup', 'drop')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (city, point_name)
);

CREATE INDEX IF NOT EXISTS idx_dc_route_points_city ON public.route_points (city, sort_order);

-- 2. Lock down direct table access on sensitive tables (PIN & OTP hashes never leave DB)
REVOKE ALL ON TABLE public.users FROM anon, authenticated;
REVOKE ALL ON TABLE public.phone_otps FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rides TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.seat_bookings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.parcel_bookings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.backend_config TO anon, authenticated;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phone_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seat_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parcel_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backend_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dc_users_deny_all ON public.users;
CREATE POLICY dc_users_deny_all ON public.users FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS dc_phone_otps_deny_all ON public.phone_otps;
CREATE POLICY dc_phone_otps_deny_all ON public.phone_otps FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS dc_rides_all ON public.rides;
CREATE POLICY dc_rides_all ON public.rides FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS dc_seat_bookings_all ON public.seat_bookings;
CREATE POLICY dc_seat_bookings_all ON public.seat_bookings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS dc_parcel_bookings_all ON public.parcel_bookings;
CREATE POLICY dc_parcel_bookings_all ON public.parcel_bookings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS dc_config_all ON public.backend_config;
CREATE POLICY dc_config_all ON public.backend_config FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

GRANT SELECT ON TABLE public.route_points TO anon, authenticated;
ALTER TABLE public.route_points ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dc_route_points_select ON public.route_points;
CREATE POLICY dc_route_points_select ON public.route_points FOR SELECT TO anon, authenticated USING (is_active = TRUE);

-- Helper to strip password_hash before returning a user JSON row
CREATE OR REPLACE FUNCTION public._dc_user_json(u public.users)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
SET search_path = public, extensions
AS $$
  SELECT jsonb_build_object(
    'id', u.id,
    'role', u.role,
    'name', u.name,
    'phone', u.phone,
    'email', u.email,
    'city', u.city,
    'phoneVerified', u.phone_verified,
    'vehicleName', u.vehicle_name,
    'vehicleNumber', u.vehicle_number,
    'availableDates', COALESCE(u.available_dates, '[]'::jsonb),
    'seatRateToAdmin', u.seat_rate_to_admin,
    'assignedHub', u.assigned_hub,
    'failedLoginAttempts', u.failed_login_attempts,
    'lockedUntil', CASE WHEN u.locked_until IS NOT NULL THEN (extract(epoch from u.locked_until) * 1000)::bigint ELSE NULL END,
    'isActive', u.is_active,
    'createdAt', u.created_at
  );
$$;

-- Helper to normalize Indian mobile input to last 10 digits
CREATE OR REPLACE FUNCTION public._dc_normalize_phone(raw_val TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, extensions
AS $$
DECLARE
  digits TEXT;
BEGIN
  digits := regexp_replace(COALESCE(raw_val, ''), '\D', '', 'g');
  IF length(digits) > 10 AND left(digits, 2) = '91' THEN
    RETURN right(digits, 10);
  ELSIF length(digits) = 11 AND left(digits, 1) = '0' THEN
    RETURN substr(digits, 2);
  END IF;
  RETURN digits;
END;
$$;

-- 3. Seed Super Admin (8087998486, PIN 654321) + Default Backend Config
CREATE OR REPLACE FUNCTION public.dailycab_seed_defaults()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  INSERT INTO public.users (id, role, name, phone, email, password_hash, city, phone_verified)
  VALUES (
    'usr_superadmin_1',
    'superadmin',
    'DailyCab Super Admin',
    '8087998486',
    'superadmin@dailycab.co.in',
    crypt('654321', gen_salt('bf')),
    'Shrirampur',
    TRUE
  )
  ON CONFLICT (id) DO UPDATE SET
    phone = CASE WHEN public.users.phone = '9529657000' THEN '8087998486' ELSE public.users.phone END;

  INSERT INTO public.backend_config (
    id,
    booking_rules,
    parcel_rules,
    parcel_weights,
    parcel_types,
    parcel_categories,
    alternative_travel_baseline_per_trip,
    popular_cities
  )
  VALUES (
    1,
    '[
      "Arrive at your selected pickup point at least 10 minutes before scheduled departure.",
      "Free cancellation up to 4 hours before departure; 25% fee applies within 4 hours.",
      "Each seat includes 1 cabin bag (up to 10 kg) and 1 small backpack.",
      "If your preferred vehicle exceeds capacity, DailyCab may assign a verified partner cab at the same fare.",
      "Final seat confirmation is verified by our dispatch admin via phone/WhatsApp."
    ]'::jsonb,
    '[
      "All parcels must be properly sealed and labeled with receiver name and active mobile number.",
      "Prohibited items: cash, jewelry, flammable goods, alcohol, illegal or hazardous materials.",
      "Probable fare range depends on exact weight & dimensions verified at pickup.",
      "Receiver must verify OTP/ID at the destination drop hub or handover point.",
      "Same-day express transit depends on cab departure slot and admin confirmation."
    ]'::jsonb,
    '[
      {"id": "w_under_1", "label": "Under 1 kg (Envelope / Small)", "minPrice": 120, "maxPrice": 180},
      {"id": "w_1_5", "label": "1 – 5 kg (Standard Box / Bag)", "minPrice": 200, "maxPrice": 320},
      {"id": "w_5_15", "label": "5 – 15 kg (Medium Carton)", "minPrice": 350, "maxPrice": 550},
      {"id": "w_15_30", "label": "15 – 30 kg (Heavy / Bulk)", "minPrice": 600, "maxPrice": 900}
    ]'::jsonb,
    '[
      "Documents & Envelopes",
      "Medicines & Healthcare",
      "Electronics & Gadgets",
      "Home Food / Tiffin",
      "Clothing & Personal Bag",
      "Auto / Hardware Spare Parts"
    ]'::jsonb,
    '[
      {"id": "Standard", "label": "Standard Transit", "multiplier": 1.0},
      {"id": "Express", "label": "Express Same-Day", "multiplier": 1.25},
      {"id": "Fragile", "label": "Fragile Care", "multiplier": 1.3},
      {"id": "Perishable", "label": "Perishable / Food", "multiplier": 1.15}
    ]'::jsonb,
    1150,
    '[
      "Shrirampur",
      "Sangamner",
      "Rahuri",
      "Ahilyanagar",
      "Alephata",
      "Pune (Wakad / Hinjawadi)",
      "Pune (Shivajinagar)",
      "Pune Airport (Lohegaon)"
    ]'::jsonb
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Check whether a 10-digit mobile number already exists (returns boolean only; no PII exposed)
CREATE OR REPLACE FUNCTION public.dailycab_check_phone(p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_phone TEXT;
  v_exists BOOLEAN;
BEGIN
  v_phone := public._dc_normalize_phone(p_phone);
  IF v_phone !~ '^\d{10}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mobile number must be exactly 10 digits.');
  END IF;

  SELECT EXISTS (SELECT 1 FROM public.users WHERE phone = v_phone) INTO v_exists;
  IF NOT v_exists THEN
    PERFORM public.dailycab_seed_defaults();
    SELECT EXISTS (SELECT 1 FROM public.users WHERE phone = v_phone) INTO v_exists;
  END IF;

  RETURN jsonb_build_object('ok', true, 'phone', v_phone, 'exists', v_exists);
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_check_phone(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_check_phone(TEXT) TO anon, authenticated, service_role;

-- 4. Mobile Number OTP Request, Verification & Forgot PIN Reset RPCs
DROP FUNCTION IF EXISTS public.dailycab_request_phone_otp(TEXT);
DROP FUNCTION IF EXISTS public.dailycab_request_phone_otp(TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.dailycab_request_phone_otp(
  p_phone TEXT,
  p_purpose TEXT DEFAULT 'signup'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_phone TEXT;
  v_purpose TEXT;
  v_existing public.phone_otps;
  v_otp TEXT;
  v_wait INTEGER;
BEGIN
  v_phone := public._dc_normalize_phone(p_phone);
  v_purpose := CASE WHEN lower(trim(COALESCE(p_purpose, 'signup'))) = 'forgot_pin' THEN 'forgot_pin' ELSE 'signup' END;

  IF v_phone !~ '^\d{10}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mobile number must be exactly 10 digits.');
  END IF;

  IF v_purpose = 'forgot_pin' THEN
    IF NOT EXISTS (SELECT 1 FROM public.users WHERE phone = v_phone AND is_active = TRUE) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'No active account found for this mobile number.');
    END IF;
  ELSE
    IF EXISTS (SELECT 1 FROM public.users WHERE phone = v_phone) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'This mobile number is already registered. Please sign in.');
    END IF;
  END IF;

  SELECT * INTO v_existing FROM public.phone_otps WHERE phone = v_phone;
  IF FOUND AND v_existing.last_sent_at > (NOW() - INTERVAL '30 seconds') THEN
    v_wait := GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((v_existing.last_sent_at + INTERVAL '30 seconds') - NOW())))::INTEGER);
    RETURN jsonb_build_object('ok', false, 'error', format('Please wait %s second(s) before requesting another OTP.', v_wait));
  END IF;

  v_otp := lpad((floor(random() * 1000000))::INTEGER::TEXT, 6, '0');

  INSERT INTO public.phone_otps (phone, purpose, otp_hash, expires_at, attempts, verified, verification_token, last_sent_at)
  VALUES (v_phone, v_purpose, crypt(v_otp, gen_salt('bf')), NOW() + INTERVAL '5 minutes', 0, FALSE, NULL, NOW())
  ON CONFLICT (phone) DO UPDATE SET
    purpose = EXCLUDED.purpose,
    otp_hash = EXCLUDED.otp_hash,
    expires_at = EXCLUDED.expires_at,
    attempts = 0,
    verified = FALSE,
    verification_token = NULL,
    last_sent_at = NOW();

  -- NOTE: When using the `send-otp` Edge Function with a live SMS provider (MSG91/Fast2SMS/Twilio),
  -- the Edge Function sends `test_otp` by SMS and removes it before replying to the browser.
  RETURN jsonb_build_object('ok', true, 'phone', v_phone, 'purpose', v_purpose, 'expires_in', 300, 'test_otp', v_otp);
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_request_phone_otp(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dailycab_request_phone_otp(TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.dailycab_request_forgot_pin_otp(p_phone TEXT)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT public.dailycab_request_phone_otp(p_phone, 'forgot_pin');
$$;

REVOKE ALL ON FUNCTION public.dailycab_request_forgot_pin_otp(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_request_forgot_pin_otp(TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.dailycab_verify_phone_otp(p_phone TEXT, p_otp TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_phone TEXT;
  v_otp TEXT;
  v_rec public.phone_otps;
  v_token TEXT;
  v_left INTEGER;
BEGIN
  v_phone := public._dc_normalize_phone(p_phone);
  v_otp := regexp_replace(COALESCE(p_otp, ''), '\D', '', 'g');

  IF v_phone !~ '^\d{10}$' OR v_otp !~ '^\d{6}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Enter a valid 10-digit mobile number and 6-digit OTP.');
  END IF;

  SELECT * INTO v_rec FROM public.phone_otps WHERE phone = v_phone;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No OTP requested for this mobile number. Click Send OTP first.');
  END IF;

  IF v_rec.expires_at < NOW() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'OTP expired. Please request a new OTP.');
  END IF;

  IF v_rec.attempts >= 5 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Too many wrong OTP attempts. Request a new OTP.');
  END IF;

  IF v_rec.otp_hash <> crypt(v_otp, v_rec.otp_hash) THEN
    UPDATE public.phone_otps SET attempts = attempts + 1 WHERE phone = v_phone;
    v_left := GREATEST(0, 5 - (v_rec.attempts + 1));
    RETURN jsonb_build_object('ok', false, 'error', format('Incorrect OTP. %s attempt(s) remaining.', v_left));
  END IF;

  v_token := encode(gen_random_bytes(16), 'hex');
  UPDATE public.phone_otps
  SET verified = TRUE, verification_token = v_token
  WHERE phone = v_phone;

  RETURN jsonb_build_object('ok', true, 'phone', v_phone, 'verification_token', v_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_reset_pin_with_otp(
  p_phone TEXT,
  p_verification_token TEXT,
  p_new_pin TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_phone TEXT;
  v_otp public.phone_otps;
  v_user public.users;
BEGIN
  v_phone := public._dc_normalize_phone(p_phone);
  IF v_phone !~ '^\d{10}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mobile number must be exactly 10 digits.');
  END IF;
  IF COALESCE(p_new_pin, '') !~ '^\d{6}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'New PIN must be exactly 6 numeric digits.');
  END IF;

  SELECT * INTO v_otp FROM public.phone_otps WHERE phone = v_phone;
  IF NOT FOUND
     OR NOT v_otp.verified
     OR v_otp.purpose IS DISTINCT FROM 'forgot_pin'
     OR v_otp.verification_token IS DISTINCT FROM p_verification_token
     OR v_otp.expires_at < (NOW() - INTERVAL '15 minutes') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Please verify your 10-digit mobile number with Forgot PIN OTP first.');
  END IF;

  UPDATE public.users
  SET password_hash = crypt(p_new_pin, gen_salt('bf')),
      failed_login_attempts = 0,
      locked_until = NULL
  WHERE phone = v_phone AND is_active = TRUE
  RETURNING * INTO v_user;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No active account found for this mobile number.');
  END IF;

  DELETE FROM public.phone_otps WHERE phone = v_phone;

  RETURN jsonb_build_object('ok', true, 'user', public._dc_user_json(v_user));
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_reset_pin_with_otp(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_reset_pin_with_otp(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- 5. Passenger-Only Registration + Unified 6-Digit PIN Login (5-Attempt Lockout)
CREATE OR REPLACE FUNCTION public.dailycab_register(
  p_name TEXT,
  p_phone TEXT,
  p_email TEXT,
  p_city TEXT,
  p_pin TEXT,
  p_verification_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_phone TEXT;
  v_email TEXT;
  v_otp public.phone_otps;
  v_id TEXT;
  v_user public.users;
BEGIN
  v_phone := public._dc_normalize_phone(p_phone);
  v_email := lower(trim(COALESCE(p_email, '')));

  IF length(trim(COALESCE(p_name, ''))) < 2 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Please enter your full name.');
  END IF;
  IF v_phone !~ '^\d{10}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mobile number must be exactly 10 digits.');
  END IF;
  IF COALESCE(p_pin, '') !~ '^\d{6}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'PIN must be exactly 6 numeric digits.');
  END IF;

  SELECT * INTO v_otp FROM public.phone_otps WHERE phone = v_phone;
  IF NOT FOUND OR NOT v_otp.verified OR v_otp.verification_token IS DISTINCT FROM p_verification_token OR v_otp.expires_at < (NOW() - INTERVAL '15 minutes') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Please verify your 10-digit mobile number with OTP first.');
  END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE phone = v_phone OR lower(email) = v_email) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'An account with this mobile number or email already exists.');
  END IF;

  v_id := 'usr-' || floor(1000 + random() * 9000)::INT::TEXT || '-' || substr(encode(gen_random_bytes(3), 'hex'), 1, 4);

  INSERT INTO public.users (id, role, name, phone, email, password_hash, city, phone_verified)
  VALUES (v_id, 'passenger', trim(p_name), v_phone, v_email, crypt(p_pin, gen_salt('bf')), trim(COALESCE(p_city, '')), TRUE)
  RETURNING * INTO v_user;

  DELETE FROM public.phone_otps WHERE phone = v_phone;

  RETURN jsonb_build_object('ok', true, 'user', public._dc_user_json(v_user));
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_login(p_identifier TEXT, p_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_raw TEXT;
  v_phone TEXT;
  v_user public.users;
  v_mins INTEGER;
  v_attempts INTEGER;
  v_remaining INTEGER;
BEGIN
  PERFORM public.dailycab_seed_defaults();

  IF COALESCE(p_pin, '') !~ '^\d{6}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Please enter all 6 digits of your numeric PIN.');
  END IF;

  v_raw := lower(trim(COALESCE(p_identifier, '')));
  v_phone := public._dc_normalize_phone(p_identifier);

  SELECT * INTO v_user
  FROM public.users
  WHERE is_active = TRUE
    AND (lower(email) = v_raw OR (v_phone <> '' AND phone = v_phone) OR lower(phone) = v_raw)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Account not found. Check your mobile number/email or create a new account.');
  END IF;

  IF v_user.locked_until IS NOT NULL AND v_user.locked_until > NOW() THEN
    v_mins := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_user.locked_until - NOW())) / 60.0)::INTEGER);
    RETURN jsonb_build_object('ok', false, 'locked', true, 'error', format('Too many wrong PIN attempts. Account locked for %s minute(s). Contact Super Admin to unlock.', v_mins));
  END IF;

  IF v_user.password_hash <> crypt(p_pin, v_user.password_hash) THEN
    v_attempts := COALESCE(v_user.failed_login_attempts, 0) + 1;
    IF v_attempts >= 5 THEN
      UPDATE public.users
      SET failed_login_attempts = v_attempts, locked_until = NOW() + INTERVAL '15 minutes'
      WHERE id = v_user.id;
      RETURN jsonb_build_object('ok', false, 'locked', true, 'error', 'Account locked for 15 minutes after 5 failed PIN attempts.');
    ELSE
      UPDATE public.users SET failed_login_attempts = v_attempts WHERE id = v_user.id;
      v_remaining := 5 - v_attempts;
      RETURN jsonb_build_object('ok', false, 'error', format('Invalid 6-digit PIN. %s attempt(s) remaining before 15-minute lock.', v_remaining));
    END IF;
  END IF;

  UPDATE public.users
  SET failed_login_attempts = 0, locked_until = NULL
  WHERE id = v_user.id
  RETURNING * INTO v_user;

  RETURN jsonb_build_object('ok', true, 'user', public._dc_user_json(v_user));
END;
$$;

-- 6. Session Refresh & Super Admin User/Role/PIN Management RPCs
CREATE OR REPLACE FUNCTION public.dailycab_get_session_user(p_user_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.users;
BEGIN
  PERFORM public.dailycab_seed_defaults();
  SELECT * INTO v_user FROM public.users WHERE id = p_user_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false);
  END IF;
  RETURN jsonb_build_object('ok', true, 'user', public._dc_user_json(v_user));
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_list_vendors_public()
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT COALESCE(jsonb_agg(public._dc_user_json(u)), '[]'::jsonb)
  FROM public.users u
  WHERE u.role = 'vendor' AND u.is_active = TRUE;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_superadmin_list_users(p_actor_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.users;
BEGIN
  SELECT * INTO v_actor FROM public.users WHERE id = p_actor_id AND role = 'superadmin' AND is_active = TRUE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Only Super Admin can list all users.');
  END IF;
  RETURN jsonb_build_object(
    'ok', true,
    'users', COALESCE((SELECT jsonb_agg(public._dc_user_json(u) ORDER BY u.created_at DESC) FROM public.users u), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_superadmin_create_user(
  p_actor_id TEXT,
  p_role TEXT,
  p_name TEXT,
  p_phone TEXT,
  p_email TEXT,
  p_city TEXT,
  p_pin TEXT,
  p_vehicle_name TEXT DEFAULT NULL,
  p_vehicle_number TEXT DEFAULT NULL,
  p_assigned_hub TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.users;
  v_phone TEXT;
  v_email TEXT;
  v_id TEXT;
  v_user public.users;
BEGIN
  SELECT * INTO v_actor FROM public.users WHERE id = p_actor_id AND role = 'superadmin' AND is_active = TRUE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Only Super Admin can create users.');
  END IF;

  v_phone := public._dc_normalize_phone(p_phone);
  v_email := lower(trim(COALESCE(p_email, '')));

  IF p_role NOT IN ('passenger', 'vendor', 'helper', 'admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid role.');
  END IF;
  IF v_phone !~ '^\d{10}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mobile number must be exactly 10 digits.');
  END IF;
  IF COALESCE(p_pin, '') !~ '^\d{6}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'PIN must be exactly 6 numeric digits.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE phone = v_phone OR lower(email) = v_email) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'A user with this mobile number or email already exists.');
  END IF;

  v_id := 'usr-' || floor(1000 + random() * 9000)::INT::TEXT || '-' || substr(encode(gen_random_bytes(3), 'hex'), 1, 4);

  INSERT INTO public.users (
    id, role, name, phone, email, password_hash, city, phone_verified,
    vehicle_name, vehicle_number, available_dates, assigned_hub
  )
  VALUES (
    v_id, p_role, trim(p_name), v_phone, v_email, crypt(p_pin, gen_salt('bf')), trim(COALESCE(p_city, '')), TRUE,
    CASE WHEN p_role = 'vendor' THEN COALESCE(NULLIF(trim(p_vehicle_name), ''), 'AC Cab') ELSE NULL END,
    CASE WHEN p_role = 'vendor' THEN COALESCE(NULLIF(trim(p_vehicle_number), ''), 'MH 17 XX 0000') ELSE NULL END,
    CASE WHEN p_role = 'vendor' THEN jsonb_build_array(
      to_char(CURRENT_DATE, 'YYYY-MM-DD'),
      to_char(CURRENT_DATE + 1, 'YYYY-MM-DD'),
      to_char(CURRENT_DATE + 2, 'YYYY-MM-DD')
    ) ELSE '[]'::jsonb END,
    CASE WHEN p_role = 'helper' THEN COALESCE(NULLIF(trim(p_assigned_hub), ''), trim(COALESCE(p_city, 'Main')) || ' Hub') ELSE NULL END
  )
  RETURNING * INTO v_user;

  RETURN jsonb_build_object('ok', true, 'user', public._dc_user_json(v_user));
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_superadmin_assign_role(
  p_actor_id TEXT,
  p_target_id TEXT,
  p_role TEXT,
  p_vehicle_name TEXT DEFAULT NULL,
  p_vehicle_number TEXT DEFAULT NULL,
  p_assigned_hub TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.users;
  v_target public.users;
BEGIN
  SELECT * INTO v_actor FROM public.users WHERE id = p_actor_id AND role = 'superadmin' AND is_active = TRUE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Only Super Admin can assign roles.');
  END IF;

  SELECT * INTO v_target FROM public.users WHERE id = p_target_id;
  IF NOT FOUND OR v_target.role = 'superadmin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Target user cannot be modified.');
  END IF;

  UPDATE public.users SET
    role = p_role,
    vehicle_name = CASE WHEN p_role = 'vendor' THEN COALESCE(NULLIF(trim(p_vehicle_name), ''), vehicle_name, 'AC Cab') ELSE vehicle_name END,
    vehicle_number = CASE WHEN p_role = 'vendor' THEN COALESCE(NULLIF(trim(p_vehicle_number), ''), vehicle_number, 'MH 17 XX 0000') ELSE vehicle_number END,
    available_dates = CASE WHEN p_role = 'vendor' AND jsonb_array_length(COALESCE(available_dates, '[]'::jsonb)) = 0
      THEN jsonb_build_array(to_char(CURRENT_DATE, 'YYYY-MM-DD'), to_char(CURRENT_DATE + 1, 'YYYY-MM-DD'), to_char(CURRENT_DATE + 2, 'YYYY-MM-DD'))
      ELSE available_dates END,
    assigned_hub = CASE WHEN p_role = 'helper' THEN COALESCE(NULLIF(trim(p_assigned_hub), ''), assigned_hub, city || ' Hub') ELSE assigned_hub END
  WHERE id = p_target_id
  RETURNING * INTO v_target;

  RETURN jsonb_build_object('ok', true, 'user', public._dc_user_json(v_target));
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_superadmin_reset_pin(p_actor_id TEXT, p_target_id TEXT, p_new_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.users;
  v_target public.users;
BEGIN
  SELECT * INTO v_actor FROM public.users WHERE id = p_actor_id AND role = 'superadmin' AND is_active = TRUE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Only Super Admin can reset PINs.');
  END IF;
  IF COALESCE(p_new_pin, '') !~ '^\d{6}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'PIN must be exactly 6 numeric digits.');
  END IF;

  UPDATE public.users
  SET password_hash = crypt(p_new_pin, gen_salt('bf')),
      failed_login_attempts = 0,
      locked_until = NULL
  WHERE id = p_target_id
  RETURNING * INTO v_target;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'User not found.');
  END IF;
  RETURN jsonb_build_object('ok', true, 'user', public._dc_user_json(v_target));
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_superadmin_delete_user(p_actor_id TEXT, p_target_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.users;
BEGIN
  SELECT * INTO v_actor FROM public.users WHERE id = p_actor_id AND role = 'superadmin' AND is_active = TRUE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Only Super Admin can delete users.');
  END IF;
  DELETE FROM public.users WHERE id = p_target_id AND role <> 'superadmin';
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_update_my_profile(
  p_user_id TEXT,
  p_name TEXT,
  p_phone TEXT,
  p_email TEXT,
  p_city TEXT,
  p_vehicle_name TEXT DEFAULT NULL,
  p_vehicle_number TEXT DEFAULT NULL,
  p_available_dates JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.users;
BEGIN
  UPDATE public.users SET
    name = COALESCE(NULLIF(trim(p_name), ''), name),
    phone = CASE WHEN p_phone ~ '^\d{10}$' THEN p_phone ELSE phone END,
    email = COALESCE(NULLIF(lower(trim(p_email)), ''), email),
    city = COALESCE(trim(p_city), city),
    vehicle_name = COALESCE(p_vehicle_name, vehicle_name),
    vehicle_number = COALESCE(p_vehicle_number, vehicle_number),
    available_dates = COALESCE(p_available_dates, available_dates)
  WHERE id = p_user_id
  RETURNING * INTO v_user;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'User not found.');
  END IF;
  RETURN jsonb_build_object('ok', true, 'user', public._dc_user_json(v_user));
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_delete_my_profile(p_user_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  DELETE FROM public.users WHERE id = p_user_id AND role <> 'superadmin';
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.dailycab_change_my_pin(
  p_user_id TEXT,
  p_current_pin TEXT,
  p_new_pin TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.users;
BEGIN
  IF COALESCE(p_current_pin, '') !~ '^\d{6}$' OR COALESCE(p_new_pin, '') !~ '^\d{6}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Both current and new PINs must be 6 numeric digits.');
  END IF;

  IF p_current_pin = p_new_pin THEN
    RETURN jsonb_build_object('ok', false, 'error', 'New 6-digit PIN must be different from your current PIN.');
  END IF;

  SELECT * INTO v_user FROM public.users WHERE id = p_user_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'User not found.');
  END IF;

  IF v_user.password_hash <> crypt(p_current_pin, v_user.password_hash) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Current 6-digit PIN is incorrect.');
  END IF;

  UPDATE public.users
  SET password_hash = crypt(p_new_pin, gen_salt('bf')),
      failed_login_attempts = 0,
      locked_until = NULL
  WHERE id = p_user_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_change_my_pin(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_change_my_pin(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.dailycab_get_app_config(TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.dailycab_get_app_config(
  p_client_version_code INTEGER DEFAULT NULL,
  p_platform TEXT DEFAULT 'web'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cfg public.backend_config%ROWTYPE;
  v_soft_enabled BOOLEAN;
  v_soft_code INTEGER;
  v_force_enabled BOOLEAN;
  v_force_code INTEGER;
  v_plat TEXT := LOWER(COALESCE(NULLIF(TRIM(p_platform), ''), 'web'));
  v_update_type TEXT := 'none';
  v_android_url TEXT;
  v_ios_url TEXT;
  v_store_url TEXT;
  v_soft_msg TEXT;
  v_force_msg TEXT;
  v_effective_msg TEXT;
  v_share_title TEXT;
  v_share_msg TEXT;
  v_share_url TEXT;
BEGIN
  SELECT * INTO v_cfg FROM public.backend_config WHERE id = 1 LIMIT 1;

  v_soft_enabled := COALESCE(v_cfg.soft_update_enabled, false);
  v_soft_code := COALESCE(v_cfg.soft_update_version_code, v_cfg.version_code, 30);
  v_force_enabled := COALESCE(v_cfg.force_update_enabled, false);
  v_force_code := COALESCE(v_cfg.force_update_version_code, 25);

  v_android_url := COALESCE(NULLIF(TRIM(v_cfg.android_store_url), ''), NULLIF(TRIM(v_cfg.update_url), ''), 'https://play.google.com/store/apps/details?id=in.co.dailycab');
  v_ios_url := COALESCE(NULLIF(TRIM(v_cfg.ios_store_url), ''), NULLIF(TRIM(v_cfg.update_url), ''), 'https://apps.apple.com/app/dailycab');
  v_store_url := CASE WHEN v_plat = 'ios' THEN v_ios_url ELSE v_android_url END;

  v_soft_msg := COALESCE(NULLIF(TRIM(v_cfg.soft_update_message), ''), NULLIF(TRIM(v_cfg.update_message), ''), 'A new update of DailyCab is available. Tap OK to continue.');
  v_force_msg := COALESCE(NULLIF(TRIM(v_cfg.force_update_message), ''), NULLIF(TRIM(v_cfg.update_message), ''), 'Please update the DailyCab application from the store to continue.');
  v_share_title := COALESCE(NULLIF(TRIM(v_cfg.share_app_title), ''), 'DailyCab — Daily Cab & Parcel App');
  v_share_msg := COALESCE(NULLIF(TRIM(v_cfg.share_app_message), ''), 'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!');
  v_share_url := COALESCE(NULLIF(TRIM(v_cfg.share_app_url), ''), 'https://dailycab.co.in');

  -- Version checks apply only to native Android (APK) and iOS (IPA) apps, never web
  IF v_plat IN ('android', 'ios') AND p_client_version_code IS NOT NULL THEN
    IF v_force_enabled AND p_client_version_code <= v_force_code THEN
      v_update_type := 'force';
    ELSIF v_soft_enabled AND p_client_version_code <= v_soft_code THEN
      v_update_type := 'soft';
    END IF;
  END IF;

  v_effective_msg := CASE
    WHEN v_update_type = 'force' THEN v_force_msg
    ELSE v_soft_msg
  END;

  RETURN jsonb_build_object(
    'ok', true,
    'client_version_code', p_client_version_code,
    'version_code', GREATEST(v_soft_code, v_force_code),
    'soft_update_enabled', v_soft_enabled,
    'soft_update_version_code', v_soft_code,
    'force_update_enabled', v_force_enabled,
    'force_update_version_code', v_force_code,
    'platform', v_plat,
    'update_policy', CASE WHEN v_force_enabled THEN 'force' WHEN v_soft_enabled THEN 'soft' ELSE 'none' END,
    'update_type', v_update_type,
    'soft_update', (v_update_type = 'soft'),
    'force_update', (v_update_type = 'force'),
    'update_message', v_effective_msg,
    'soft_update_message', v_soft_msg,
    'force_update_message', v_force_msg,
    'android_store_url', v_android_url,
    'ios_store_url', v_ios_url,
    'store_url', v_store_url,
    'update_url', v_store_url,
    'share_app_title', v_share_title,
    'share_app_message', v_share_msg,
    'share_app_url', v_share_url,
    'booking_rules', COALESCE(v_cfg.booking_rules, '[]'::jsonb),
    'parcel_rules', COALESCE(v_cfg.parcel_rules, '[]'::jsonb),
    'parcel_weights', COALESCE(v_cfg.parcel_weights, '[]'::jsonb),
    'parcel_types', COALESCE(v_cfg.parcel_types, '[]'::jsonb),
    'parcel_categories', COALESCE(v_cfg.parcel_categories, '[]'::jsonb),
    'rejection_reasons', COALESCE(v_cfg.rejection_reasons, '["Passenger Not Reachable","Duplicate Booking","Travel Plan Cancelled","Seats / Cab Unavailable","Pickup Point Out of Route","Other"]'::jsonb),
    'popular_cities', COALESCE(v_cfg.popular_cities, '[]'::jsonb),
    'route_points', COALESCE(v_cfg.route_points, '{}'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_get_app_config(INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_get_app_config(INTEGER, TEXT) TO anon, authenticated, service_role;

-- Enable Realtime publication for live UI updates across devices
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.rides, public.seat_bookings, public.parcel_bookings, public.backend_config;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN OTHERS THEN NULL;
END $$;

-- Seed Super Admin + Default Config right away
SELECT public.dailycab_seed_defaults();

-- ============================================================================
-- 8. Mobile & In-App Push Notifications (FCM HTTP v1 + Expo + Native Bridge)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.device_push_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'expo', 'web')),
  provider TEXT NOT NULL CHECK (provider IN ('fcm', 'expo', 'webpush')),
  device_label TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, token)
);

CREATE INDEX IF NOT EXISTS idx_dc_push_tokens_user_active
  ON public.device_push_tokens (user_id, is_active);

CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'general',
  reference_id TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  push_status TEXT NOT NULL DEFAULT 'pending',
  push_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dc_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_dc_notifications_pending
  ON public.notifications (push_status, created_at)
  WHERE push_status = 'pending';

REVOKE ALL ON TABLE public.device_push_tokens FROM anon, authenticated;
REVOKE ALL ON TABLE public.notifications FROM anon, authenticated;

ALTER TABLE public.device_push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dc_push_tokens_deny_all ON public.device_push_tokens;
CREATE POLICY dc_push_tokens_deny_all ON public.device_push_tokens FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS dc_notifications_deny_all ON public.notifications;
CREATE POLICY dc_notifications_deny_all ON public.notifications FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public._dc_enqueue_notification(
  p_user_id TEXT,
  p_title TEXT,
  p_body TEXT,
  p_event_type TEXT,
  p_reference_id TEXT DEFAULT NULL,
  p_data JSONB DEFAULT '{}'::jsonb
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id TEXT;
BEGIN
  IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id AND is_active = TRUE) THEN
    RETURN NULL;
  END IF;

  v_id := 'ntf-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISS') || '-' || substr(encode(gen_random_bytes(4), 'hex'), 1, 8);
  INSERT INTO public.notifications (id, user_id, title, body, event_type, reference_id, data, is_read, push_status)
  VALUES (v_id, p_user_id, trim(p_title), trim(p_body), COALESCE(p_event_type, 'general'), p_reference_id, COALESCE(p_data, '{}'::jsonb), FALSE, 'pending');

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public._dc_enqueue_notification(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._dc_enqueue_notification(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO service_role;

CREATE OR REPLACE FUNCTION public.dailycab_register_push_token(
  p_user_id TEXT,
  p_token TEXT,
  p_platform TEXT DEFAULT 'android',
  p_provider TEXT DEFAULT 'fcm',
  p_device_label TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token TEXT;
  v_platform TEXT;
  v_provider TEXT;
  v_id TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id AND is_active = TRUE) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Active user not found.');
  END IF;

  v_token := trim(COALESCE(p_token, ''));
  IF length(v_token) < 10 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid push device token.');
  END IF;

  v_platform := lower(trim(COALESCE(p_platform, 'android')));
  IF v_platform NOT IN ('android', 'ios', 'expo', 'web') THEN
    v_platform := 'android';
  END IF;

  IF v_token LIKE 'ExponentPushToken[%' OR v_token LIKE 'ExpoPushToken[%' THEN
    v_provider := 'expo';
  ELSE
    v_provider := lower(trim(COALESCE(p_provider, 'fcm')));
    IF v_provider NOT IN ('fcm', 'expo', 'webpush') THEN
      v_provider := 'fcm';
    END IF;
  END IF;

  v_id := 'ptk-' || substr(encode(gen_random_bytes(6), 'hex'), 1, 12);

  INSERT INTO public.device_push_tokens (id, user_id, token, platform, provider, device_label, is_active, updated_at)
  VALUES (v_id, p_user_id, v_token, v_platform, v_provider, COALESCE(trim(p_device_label), ''), TRUE, NOW())
  ON CONFLICT (user_id, token) DO UPDATE SET
    platform = EXCLUDED.platform,
    provider = EXCLUDED.provider,
    device_label = CASE WHEN EXCLUDED.device_label <> '' THEN EXCLUDED.device_label ELSE public.device_push_tokens.device_label END,
    is_active = TRUE,
    updated_at = NOW();

  RETURN jsonb_build_object('ok', true, 'platform', v_platform, 'provider', v_provider);
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_register_push_token(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_register_push_token(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.dailycab_unregister_push_token(p_user_id TEXT, p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  UPDATE public.device_push_tokens
  SET is_active = FALSE, updated_at = NOW()
  WHERE user_id = p_user_id AND token = trim(COALESCE(p_token, ''));
  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_unregister_push_token(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_unregister_push_token(TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.dailycab_list_notifications(p_user_id TEXT, p_limit INTEGER DEFAULT 30)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_limit INTEGER;
  v_unread INTEGER;
  v_items JSONB;
  v_devices JSONB;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id AND is_active = TRUE) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'User not found.');
  END IF;

  v_limit := LEAST(GREATEST(COALESCE(p_limit, 30), 1), 100);

  SELECT COUNT(*)::INTEGER INTO v_unread
  FROM public.notifications
  WHERE user_id = p_user_id AND is_read = FALSE;

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_items
  FROM (
    SELECT
      id,
      title,
      body,
      event_type AS "eventType",
      reference_id AS "referenceId",
      data,
      is_read AS "isRead",
      push_status AS "pushStatus",
      created_at AS "createdAt"
    FROM public.notifications
    WHERE user_id = p_user_id
    ORDER BY created_at DESC
    LIMIT v_limit
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(d)), '[]'::jsonb) INTO v_devices
  FROM (
    SELECT
      id,
      platform,
      provider,
      device_label AS "deviceLabel",
      updated_at AS "updatedAt"
    FROM public.device_push_tokens
    WHERE user_id = p_user_id AND is_active = TRUE
    ORDER BY updated_at DESC
  ) d;

  RETURN jsonb_build_object(
    'ok', true,
    'unreadCount', COALESCE(v_unread, 0),
    'notifications', COALESCE(v_items, '[]'::jsonb),
    'devices', COALESCE(v_devices, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_list_notifications(TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_list_notifications(TEXT, INTEGER) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.dailycab_mark_notifications_read(p_user_id TEXT, p_notification_id TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF p_notification_id IS NULL OR trim(p_notification_id) = '' THEN
    UPDATE public.notifications SET is_read = TRUE WHERE user_id = p_user_id AND is_read = FALSE;
  ELSE
    UPDATE public.notifications SET is_read = TRUE WHERE user_id = p_user_id AND id = p_notification_id;
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_mark_notifications_read(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_mark_notifications_read(TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.dailycab_send_test_notification(p_user_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id TEXT;
BEGIN
  v_id := public._dc_enqueue_notification(
    p_user_id,
    'DailyCab Push Connected',
    'Your DailyCab account is ready to receive instant ride & parcel alerts on mobile.',
    'test_push',
    NULL,
    jsonb_build_object('source', 'test_push')
  );
  IF v_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Active user not found.');
  END IF;
  RETURN jsonb_build_object('ok', true, 'notificationId', v_id);
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_send_test_notification(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_send_test_notification(TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.dailycab_send_offer_notification(
  p_actor_id TEXT,
  p_target_user_id TEXT DEFAULT NULL,
  p_title TEXT DEFAULT '',
  p_body TEXT DEFAULT '',
  p_promo_code TEXT DEFAULT NULL,
  p_target_tab TEXT DEFAULT 'search'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor_role TEXT;
  v_uid TEXT;
  v_ntf_id TEXT;
  v_count INTEGER := 0;
  v_ids TEXT[] := ARRAY[]::TEXT[];
  v_title TEXT := NULLIF(TRIM(COALESCE(p_title, '')), '');
  v_body TEXT := NULLIF(TRIM(COALESCE(p_body, '')), '');
  v_promo TEXT := NULLIF(TRIM(COALESCE(p_promo_code, '')), '');
  v_tab TEXT := COALESCE(NULLIF(TRIM(COALESCE(p_target_tab, '')), ''), 'search');
  v_data JSONB;
BEGIN
  SELECT role INTO v_actor_role FROM public.users WHERE id = p_actor_id AND is_active = TRUE;
  IF v_actor_role IS NULL OR v_actor_role NOT IN ('admin', 'superadmin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Only Admin or Super Admin can send user offer notifications.');
  END IF;

  IF v_title IS NULL OR v_body IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Offer title and message are required.');
  END IF;

  v_data := jsonb_build_object(
    'targetTab', v_tab,
    'promoCode', COALESCE(v_promo, ''),
    'source', 'admin_offer'
  );

  IF p_target_user_id IS NOT NULL AND TRIM(p_target_user_id) <> '' THEN
    v_ntf_id := public._dc_enqueue_notification(
      TRIM(p_target_user_id),
      v_title,
      v_body,
      'offer_promo',
      v_promo,
      v_data
    );
    IF v_ntf_id IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Target user not found or inactive.');
    END IF;
    v_ids := array_append(v_ids, v_ntf_id);
    v_count := 1;
  ELSE
    FOR v_uid IN SELECT id FROM public.users WHERE role = 'passenger' AND is_active = TRUE LOOP
      v_ntf_id := public._dc_enqueue_notification(
        v_uid,
        v_title,
        v_body,
        'offer_promo',
        v_promo,
        v_data
      );
      IF v_ntf_id IS NOT NULL THEN
        v_ids := array_append(v_ids, v_ntf_id);
        v_count := v_count + 1;
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'count', v_count,
    'notificationIds', to_jsonb(v_ids)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.dailycab_send_offer_notification(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dailycab_send_offer_notification(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public._dc_trg_seat_booking_notify()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin_id TEXT;
  v_title TEXT;
  v_body TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR v_admin_id IN SELECT id FROM public.users WHERE role IN ('superadmin', 'admin') AND is_active = TRUE LOOP
      PERFORM public._dc_enqueue_notification(
        v_admin_id,
        'New Seat Booking Request',
        format('%s requested %s seat(s) (%s to %s).', NEW.passenger_name, NEW.seats, COALESCE(NULLIF(NEW.pickup_point, ''), 'Pickup'), COALESCE(NULLIF(NEW.drop_point, ''), 'Drop')),
        'seat_booking_created',
        NEW.id,
        jsonb_build_object('bookingId', NEW.id, 'rideId', NEW.ride_id, 'status', NEW.status)
      );
    END LOOP;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NEW.status = 'approved' THEN
        v_title := 'Seat Booking Approved';
        v_body := format('Your %s seat(s) (%s to %s) are confirmed!', NEW.seats, NEW.pickup_point, NEW.drop_point);
      ELSIF NEW.status = 'shared_vendor' THEN
        v_title := 'Partner Cab Assigned';
        v_body := format('A verified DailyCab partner cab has been assigned for your %s seat(s).', NEW.seats);
      ELSIF NEW.status = 'rejected' THEN
        v_title := 'Seat Booking Rejected';
        v_body := CASE
          WHEN NULLIF(TRIM(NEW.admin_note), '') IS NOT NULL
            THEN format('Your seat request (%s to %s): %s', NEW.pickup_point, NEW.drop_point, TRIM(NEW.admin_note))
          ELSE format('Your seat request (%s to %s) was not confirmed.', NEW.pickup_point, NEW.drop_point)
        END;
      ELSIF NEW.status = 'completed' THEN
        v_title := 'Trip Completed';
        v_body := 'Thank you for travelling with DailyCab!';
      ELSE
        v_title := 'Booking Status Updated';
        v_body := format('Your seat booking status is now %s.', NEW.status);
      END IF;

      PERFORM public._dc_enqueue_notification(
        NEW.passenger_id,
        v_title,
        v_body,
        'seat_booking_updated',
        NEW.id,
        jsonb_build_object('bookingId', NEW.id, 'rideId', NEW.ride_id, 'status', NEW.status)
      );
    END IF;

    IF NEW.vendor_id IS NOT NULL AND NEW.vendor_id IS DISTINCT FROM OLD.vendor_id THEN
      PERFORM public._dc_enqueue_notification(
        NEW.vendor_id,
        'New Shared Ride Assigned',
        format('%s (%s seat(s), %s to %s) assigned to your vehicle.', NEW.passenger_name, NEW.seats, NEW.pickup_point, NEW.drop_point),
        'seat_shared_vendor',
        NEW.id,
        jsonb_build_object('bookingId', NEW.id, 'rideId', NEW.ride_id)
      );
    END IF;

    IF NEW.vendor_status IS NOT NULL AND NEW.vendor_status IS DISTINCT FROM OLD.vendor_status THEN
      FOR v_admin_id IN SELECT id FROM public.users WHERE role IN ('superadmin', 'admin') AND is_active = TRUE LOOP
        PERFORM public._dc_enqueue_notification(
          v_admin_id,
          'Vendor Ride Status Update',
          format('Partner %s booking for %s.', NEW.vendor_status, NEW.passenger_name),
          'vendor_status_updated',
          NEW.id,
          jsonb_build_object('bookingId', NEW.id, 'vendorStatus', NEW.vendor_status)
        );
      END LOOP;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dc_seat_booking_notify ON public.seat_bookings;
CREATE TRIGGER trg_dc_seat_booking_notify
  AFTER INSERT OR UPDATE ON public.seat_bookings
  FOR EACH ROW EXECUTE FUNCTION public._dc_trg_seat_booking_notify();

CREATE OR REPLACE FUNCTION public._dc_trg_parcel_booking_notify()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin_id TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR v_admin_id IN SELECT id FROM public.users WHERE role IN ('superadmin', 'admin') AND is_active = TRUE LOOP
      PERFORM public._dc_enqueue_notification(
        v_admin_id,
        'New Parcel Request',
        format('%s booked %s (%s to %s).', NEW.sender_name, NEW.parcel_type, NEW.source, NEW.destination),
        'parcel_created',
        NEW.id,
        jsonb_build_object('parcelId', NEW.id, 'rideId', NEW.ride_id, 'status', NEW.status)
      );
    END LOOP;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      PERFORM public._dc_enqueue_notification(
        NEW.passenger_id,
        CASE WHEN NEW.status = 'rejected' THEN 'Parcel Booking Rejected' ELSE 'Parcel Status Updated' END,
        CASE
          WHEN NEW.status = 'rejected' AND NULLIF(TRIM(NEW.admin_note), '') IS NOT NULL
            THEN format('Your %s parcel (%s to %s): %s', NEW.parcel_type, NEW.source, NEW.destination, TRIM(NEW.admin_note))
          ELSE format('Your %s parcel (%s to %s) is now: %s.', NEW.parcel_type, NEW.source, NEW.destination, replace(NEW.status, '_', ' '))
        END,
        'parcel_updated',
        NEW.id,
        jsonb_build_object('parcelId', NEW.id, 'rideId', NEW.ride_id, 'status', NEW.status)
      );
    END IF;

    IF NEW.vendor_id IS NOT NULL AND NEW.vendor_id IS DISTINCT FROM OLD.vendor_id THEN
      PERFORM public._dc_enqueue_notification(
        NEW.vendor_id,
        'New Parcel Assigned',
        format('%s (%s to %s) assigned for delivery.', NEW.parcel_type, NEW.source, NEW.destination),
        'parcel_assigned_vendor',
        NEW.id,
        jsonb_build_object('parcelId', NEW.id, 'rideId', NEW.ride_id)
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dc_parcel_booking_notify ON public.parcel_bookings;
CREATE TRIGGER trg_dc_parcel_booking_notify
  AFTER INSERT OR UPDATE ON public.parcel_bookings
  FOR EACH ROW EXECUTE FUNCTION public._dc_trg_parcel_booking_notify();
