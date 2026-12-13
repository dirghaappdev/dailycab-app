/**
 * DailyCab Supabase Cloud Database Configuration
 * ----------------------------------------------
 * 1. Create a free Supabase project at https://supabase.com/
 * 2. Run `supabase/schema.sql` inside Supabase Dashboard -> SQL Editor
 * 3. Copy Project URL & anon public key from Project Settings -> API below.
 *
 * Until filled in (or configured via the in-portal "Database" setup modal),
 * DailyCab falls back cleanly to Firebase (if configured) or Local Browser DB.
 */
window.DAILYCAB_SUPABASE_CONFIG = {
  url: 'https://jhrhvwouiippxxceeylg.supabase.co',
  anonKey: 'sb_publishable_wXZYGNjvTW6-7K02QhhuXA_VxnuVa5P',
  useEdgeFunctionOtp: true
};
