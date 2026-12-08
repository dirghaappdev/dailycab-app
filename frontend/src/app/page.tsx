'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import PinOtpInput from '@/components/PinOtpInput';

export default function AuthPage() {
  const router = useRouter();
  const { user, loading, setSession } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Passenger-only public registration fields
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [deviceEmailDetected, setDeviceEmailDetected] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [loading, user, router]);

  useEffect(() => {
    const applyDeviceAccount = (payload: { email?: string; name?: string; phone?: string; city?: string } | null | undefined) => {
      if (!payload || typeof payload !== 'object') return;
      const cleanEmail = String(payload.email || '').trim().toLowerCase();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setRegEmail((prev) => prev || cleanEmail);
        setDeviceEmailDetected(true);
      }
      if (payload.name) {
        const cleanName = String(payload.name).trim();
        setRegName((prev) => prev || cleanName);
      }
      if (payload.phone) {
        const cleanPhone = String(payload.phone).trim();
        setRegPhone((prev) => prev || cleanPhone);
      }
      if (payload.city) {
        const cleanCity = String(payload.city).trim();
        setRegCity((prev) => prev || cleanCity);
      }
    };

    const win = window as unknown as Record<string, unknown>;
    win.DailyCabNativeBridge = {
      setDeviceAccount: applyDeviceAccount,
      setDeviceEmail: (email: string, name?: string) => applyDeviceAccount({ email, name }),
    };

    const candidates = [win.DailyCabAndroid, win.AndroidBridge] as Array<{
      getDeviceAccount?: () => unknown;
      getSignedInEmail?: () => string;
    } | undefined>;
    for (const bridge of candidates) {
      if (!bridge) continue;
      try {
        if (typeof bridge.getDeviceAccount === 'function') {
          const raw = bridge.getDeviceAccount();
          applyDeviceAccount(typeof raw === 'string' ? JSON.parse(raw) : (raw as { email?: string }));
        } else if (typeof bridge.getSignedInEmail === 'function') {
          applyDeviceAccount({ email: bridge.getSignedInEmail() });
        }
      } catch {
        // Ignore bridge read failures when running outside Android WebView
      }
    }

    const params = new URLSearchParams(window.location.search);
    const paramEmail = params.get('device_email') || params.get('email');
    if (paramEmail) {
      applyDeviceAccount({
        email: paramEmail,
        name: params.get('device_name') || undefined,
        phone: params.get('device_phone') || undefined,
        city: params.get('device_city') || undefined,
      });
    }
  }, []);

  const fillDemo = (demoId: string, demoPin = '123456') => {
    setMode('login');
    setIdentifier(demoId);
    setPassword(demoPin);
    setError('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(password)) {
      setError('Please enter a valid 6-digit numeric PIN.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.login(identifier, password);
      setSession(res.access_token, res.user);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach FastAPI server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(regPassword)) {
      setError('PIN must be exactly 6 numeric digits.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.register({
        name: regName,
        phone: regPhone,
        email: regEmail,
        city: regCity,
        pin: regPassword,
      });
      setSession(res.access_token, res.user);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 text-brand-blueDeep">
      <header className="bg-brand-blue text-white border-b-4 border-brand-green shadow-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/dailycab-logo.jpg" alt="Daily Cab Logo" className="w-10 h-10 rounded-xl object-cover border border-white/60 shadow-md" />
            <div>
              <div className="font-bold text-lg tracking-tight text-white">daily cab</div>
              <div className="text-[10px] font-semibold text-blue-100 uppercase tracking-wider">
                Your Journey. Our Commitment.
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-mono text-brand-greenLight font-bold">
            v2.0.0
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Brand Story + Demo Quick Fill */}
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 border border-emerald-300 text-emerald-900">
              One App • Automatic Role Detection
            </span>
            <h1 className="text-3xl sm:text-5xl font-black text-brand-blueDeep leading-tight">
              Unified Mobility for <span className="text-brand-blue underline decoration-brand-green decoration-4 underline-offset-4">Riders, Admins &amp; Vendors</span>
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              Sign in with your mobile number or email — zero login dropdowns. The backend detects your role and opens your tailored workspace automatically.
            </p>

            <div className="p-4 rounded-2xl bg-white border-2 border-blue-200 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between text-xs flex-wrap gap-1">
                <span className="font-bold uppercase tracking-wider text-brand-blue">Quick Demo Accounts</span>
                <span className="text-slate-500">Demo PIN: <code className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">123456</code> • SuperAdmin: <code className="px-1.5 py-0.5 rounded bg-blue-100 text-brand-blueDeep font-bold">654321</code></span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <button type="button" onClick={() => fillDemo('9876543210')} className="px-2.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-brand-blue text-xs font-bold">
                  Passenger
                </button>
                <button type="button" onClick={() => fillDemo('9529657000', '654321')} className="px-2.5 py-2 rounded-xl bg-brand-blueDeep hover:bg-brand-blue text-white text-xs font-bold">
                  SuperAdmin
                </button>
                <button type="button" onClick={() => fillDemo('9529657004')} className="px-2.5 py-2 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold">
                  Admin
                </button>
                <button type="button" onClick={() => fillDemo('9123456780')} className="px-2.5 py-2 rounded-xl bg-brand-greenLight hover:bg-lime-200 border border-lime-300 text-lime-900 text-xs font-bold">
                  Vendor
                </button>
                <button type="button" onClick={() => fillDemo('9988776655')} className="px-2.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold">
                  Helper
                </button>
              </div>
            </div>
          </div>

          {/* Auth Card */}
          <div className="lg:col-span-6">
            <div className="futuristic-card rounded-3xl p-6 sm:p-8 max-w-md mx-auto">
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-blue-50 border border-blue-100 mb-6">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(''); }}
                  className={`py-2.5 rounded-xl text-sm font-bold transition ${
                    mode === 'login' ? 'bg-brand-blue text-white shadow-md' : 'text-slate-600 hover:text-brand-blue'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(''); }}
                  className={`py-2.5 rounded-xl text-sm font-bold transition ${
                    mode === 'register' ? 'bg-brand-blue text-white shadow-md' : 'text-slate-600 hover:text-brand-blue'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {mode === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <h2 className="font-bold text-xl text-brand-blueDeep">Welcome Back</h2>
                    <p className="text-xs text-slate-500">Enter your mobile number or email to continue.</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number or Email</label>
                    <input
                      type="text"
                      autoComplete="username"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. 9876543210 or email@domain.com"
                      className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">6-Digit PIN</label>
                    <PinOtpInput value={password} onChange={setPassword} ariaLabelPrefix="Login PIN digit" />
                    <p className="text-[11px] text-slate-500 mt-1.5">Account locks for 15 mins after 5 wrong PIN attempts.</p>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 rounded-xl btn-bio-electric font-bold text-sm uppercase tracking-wider disabled:opacity-60"
                  >
                    {submitting ? 'Signing In...' : 'Sign In to DailyCab'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div>
                    <h2 className="font-bold text-xl text-brand-blueDeep">Create Account</h2>
                    <p className="text-xs text-slate-500">Sign up to book daily rides and highway parcels.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                      <input type="text" autoComplete="name" required value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Full Name"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                      <input type="tel" autoComplete="tel" inputMode="tel" required value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="Mobile Number"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                        {deviceEmailDetected && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                            Android Device
                          </span>
                        )}
                      </div>
                      <input type="email" autoComplete="email" inputMode="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="Email Address"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Home City</label>
                      <input type="text" autoComplete="address-level2" required value={regCity} onChange={(e) => setRegCity(e.target.value)} placeholder="City"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Create 6-Digit PIN</label>
                    <PinOtpInput value={regPassword} onChange={setRegPassword} ariaLabelPrefix="Create PIN digit" />
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 rounded-xl btn-bio-electric font-bold text-sm uppercase tracking-wider disabled:opacity-60"
                  >
                    {submitting ? 'Creating Account...' : 'Create Account & Continue'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-blue-100 bg-white/90 py-4 px-4 text-xs text-slate-600">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 DailyCab Services • Version 2.0.0</span>
          <div className="flex items-center gap-4 font-semibold text-brand-blue">
            <Link href="/policies/about" className="hover:underline">About Us</Link>
            <Link href="/policies/privacy" className="hover:underline">Privacy Policy</Link>
            <Link href="/policies/terms" className="hover:underline">Terms of Service</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
