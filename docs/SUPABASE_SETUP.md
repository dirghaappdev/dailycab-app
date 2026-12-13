# Supabase PostgreSQL & Mobile OTP Setup Guide

Your DailyCab portal (`portal.html`) now supports **Supabase (Managed PostgreSQL)** as a live, permanent database with **server-side 6-digit PIN hashing**, **5-attempt lockout**, **Super Admin-only role management**, and **Mobile Number OTP verification** during Create Account.

## Step 1: Create a Supabase Project
1. Sign up / log in at [https://supabase.com/](https://supabase.com/) and click **New Project**.
2. Choose a name (e.g. `dailycab-prod`), region (e.g. `ap-south-1` Mumbai), and database password.

## Step 2: Run the Database Schema & Secure RPCs
1. In your Supabase project dashboard, open **SQL Editor → New Query**.
2. Copy the entire contents of [`supabase/schema.sql`](../supabase/schema.sql) and click **Run**.
3. This automatically creates:
   - Tables: `users`, `phone_otps`, `rides`, `seat_bookings`, `parcel_bookings`, `backend_config`
   - Column/table security so `password_hash` and `otp_hash` are never exposed to the browser
   - Bootstrapped **Super Admin** (`8087998486` / `superadmin@dailycab.co.in`, PIN `654321`)
   - Server-side RPCs for Mobile OTP (`dailycab_request_phone_otp`, `dailycab_verify_phone_otp`), Registration (`dailycab_register`), Login + 5-attempt lockout (`dailycab_login`), and Super Admin management.

## Step 3: Connect DailyCab to Your Supabase Project
1. Go to **Project Settings → API** in Supabase and copy:
   - **Project URL** (e.g. `https://xyzcompany.supabase.co`)
   - **`anon` `public` Key**
2. Paste them into [`supabase-config.js`](../supabase-config.js) (`url` and `anonKey`) and push to GitHub, **or** click the **`Local DB`** status badge directly in `portal.html` to test live immediately.

## Step 4: Enable Live SMS OTP Delivery (Optional — Test OTP works out of the box)
- Out of the box, clicking **Send OTP** during Create Account stores a real hashed 6-digit OTP inside `phone_otps` in Supabase PostgreSQL and displays a test OTP banner when no SMS gateway is attached yet.
- To send real SMS OTPs to `+91` mobile numbers:
  1. Deploy [`supabase/functions/send-otp/index.ts`](../supabase/functions/send-otp/index.ts) via `supabase functions deploy send-otp --no-verify-jwt`.
  2. Add your SMS provider secret in **Edge Functions → Secrets** (`MSG91_AUTH_KEY` + `MSG91_TEMPLATE_ID`, `FAST2SMS_API_KEY`, or `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM`).
  3. Set `useEdgeFunctionOtp: true` in [`supabase-config.js`](../supabase-config.js).
