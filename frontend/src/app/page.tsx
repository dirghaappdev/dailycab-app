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

  // Mobile OTP verification state
  const [otpPanelOpen, setOtpPanelOpen] = useState(false);
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regOtpHint, setRegOtpHint] = useState('');
  const [verifiedToken, setVerifiedToken] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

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

  const handleSendOtp = async () => {
    setError('');
    if (!/^\d{10}$/.test(regPhone)) {
      setError('Enter a valid 10-digit mobile number before requesting OTP.');
      return;
    }
    setOtpSending(true);
    try {
      const res = await api.sendPhoneOtp(regPhone);
      setOtpPanelOpen(true);
      setRegOtpCode('');
      setVerifiedToken('');
      setOtpCooldown(30);
      setRegOtpHint(res.test_otp ? `Test OTP: ${res.test_otp}` : `OTP sent to +91 ${regPhone}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send mobile OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    if (!/^\d{6}$/.test(regOtpCode)) {
      setError('Please enter all 6 digits of your mobile OTP.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.verifyPhoneOtp(regPhone, regOtpCode);
      setVerifiedToken(res.verification_token);
      setOtpPanelOpen(false);
      setOtpCooldown(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'OTP verification failed.');
      setRegOtpCode('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{10}$/.test(regPhone)) {
      setError('Mobile number must be exactly 10 numeric digits.');
      return;
    }
    if (!verifiedToken) {
      setError('Please verify your 10-digit mobile number with OTP first.');
      return;
    }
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
        verification_token: verifiedToken,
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
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <h2 className="font-bold text-xl text-brand-blueDeep">Create Account</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {verifiedToken
                          ? 'Step 2: Complete your details & create your 6-digit PIN.'
                          : 'Step 1: Verify your 10-digit mobile number with OTP.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <span className={`px-2.5 py-1 rounded-full ${
                        verifiedToken ? 'bg-emerald-100 text-emerald-800' : 'bg-brand-blue text-white'
                      }`}>
                        {verifiedToken ? '1. Verified ✓' : '1. Mobile OTP'}
                      </span>
                      <span className="text-slate-400">›</span>
                      <span className={`px-2.5 py-1 rounded-full ${
                        verifiedToken ? 'bg-brand-blue text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        2. Details
                      </span>
                    </div>
                  </div>

                  {!verifiedToken ? (
                    <div className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center flex-1 min-w-0 rounded-xl bg-slate-50 border border-blue-200 overflow-hidden focus-within:border-brand-blue">
                            <span className="px-3 py-2.5 text-xs font-bold text-slate-500 bg-slate-100 border-r border-blue-100 select-none">+91</span>
                            <input
                              type="tel"
                              autoComplete="tel-national"
                              inputMode="numeric"
                              pattern="\d{10}"
                              minLength={10}
                              maxLength={10}
                              required
                              value={regPhone}
                              onChange={(e) => {
                                const clean = e.target.value.replace(/\D/g, '').slice(0, 10);
                                setRegPhone(clean);
                                if (verifiedToken) setVerifiedToken('');
                                if (otpPanelOpen) setOtpPanelOpen(false);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSendOtp();
                                }
                              }}
                              placeholder="10-digit mobile number"
                              className="flex-1 min-w-0 px-3 py-2.5 bg-transparent text-sm text-slate-900 outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={otpSending || otpCooldown > 0}
                            onClick={handleSendOtp}
                            className="shrink-0 px-3.5 py-2.5 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold transition disabled:opacity-60"
                          >
                            {otpCooldown > 0 ? `Resend (${otpCooldown}s)` : otpSending ? 'Sending...' : 'Send OTP'}
                          </button>
                        </div>
                      </div>

                      {otpPanelOpen && (
                        <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200 space-y-3">
                          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                            <span className="font-bold text-brand-blueDeep">Enter 6-Digit Mobile OTP</span>
                            {regOtpHint && <span className="font-semibold text-brand-blue">{regOtpHint}</span>}
                          </div>
                          <PinOtpInput value={regOtpCode} onChange={setRegOtpCode} compact autoFocus ariaLabelPrefix="Mobile OTP digit" />
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={handleVerifyOtp}
                            className="w-full py-2.5 rounded-xl bg-brand-green hover:bg-brand-greenDark text-brand-blueDeep hover:text-white text-xs font-black uppercase tracking-wider transition disabled:opacity-60"
                          >
                            {submitting ? 'Verifying...' : 'Verify & Continue →'}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <form onSubmit={handleRegister} className="space-y-3.5">
                      <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                          <span>+91 {regPhone}</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">Verified ✓</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setVerifiedToken('');
                            setOtpPanelOpen(false);
                            setRegOtpCode('');
                            setOtpCooldown(0);
                            setError('');
                          }}
                          className="text-xs font-bold text-brand-blue hover:underline"
                        >
                          Change Number
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                        <input type="text" autoComplete="name" required value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Full Name"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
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

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-3.5 rounded-xl btn-bio-electric font-bold text-sm uppercase tracking-wider disabled:opacity-60"
                      >
                        {submitting ? 'Creating Account...' : 'Create Account & Continue'}
                      </button>
                    </form>
                  )}

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}
                </div>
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
