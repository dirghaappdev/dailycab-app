# Firebase Cloud Firestore Setup Guide for DailyCab

Your DailyCab web portal (`portal.html`) now supports **permanent cloud storage & real-time sync** via **Firebase Cloud Firestore**.

## Step 1: Create a Firebase Project (Free Spark Plan)
1. Open [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Name it `dailycab-app` (or any name) and finish creating the project.

## Step 2: Enable Cloud Firestore
1. In the left sidebar, open **Build → Firestore Database** and click **Create database**.
2. Choose a region near your users (e.g. `asia-south1` / Mumbai).
3. Start in **Test mode** (or paste rules from `firestore.rules` once ready) and click **Create**.

## Step 3: Copy Your Web App Config
1. Open **Project Settings** (gear icon) → **Your apps** → click the **`</>` (Web)** icon.
2. Register the app (e.g. `DailyCab Portal`) and copy the `firebaseConfig` object (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
3. Paste those values into [`firebase-config.js`](../firebase-config.js) and push to GitHub so every user and device connects automatically.
   - **Quick test option:** You can also click the **Database: Local Demo → Connect Firebase** badge directly inside `portal.html` and paste your `firebaseConfig` JSON to test immediately.

## Firestore Collections Created Automatically
When connected for the first time on an empty database, DailyCab seeds the initial data into 5 collections:
- `users/{userId}` — Passenger, Vendor, Helper, Admin, Super Admin accounts + 6-digit PIN + 5-attempt lockout state (`failedLoginAttempts`, `lockedUntil`)
- `rides/{rideId}` — Scheduled daily cab routes and capacities
- `seatBookings/{bookingId}` — Passenger seat bookings, UPI payment metadata, and vendor dispatch state
- `parcelBookings/{parcelId}` — Highway parcel requests and pricing bands
- `config/backendConfig` — Dynamic booking rules, parcel rules, parcel weight bands, and categories
