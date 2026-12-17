'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import PinOtpInput from '@/components/PinOtpInput';
import CitySelect from '@/components/CitySelect';
import type { AppSplashConfig } from '@/types';

export default function AuthPage() {
  const router = useRouter();
  const { user, loading, setSession } = useAuth();

  const [showSplash, setShowSplash] = useState(true);
  const [appConfig, setAppConfig] = useState<AppSplashConfig | null>(null);
  const [softDismissed, setSoftDismissed] = useState(false);
  const [authStep, setAuthStep] = useState<'phone' | 'pin' | 'otp' | 'signup' | 'forgot-otp' | 'forgot-reset'>('phone');
  const [authPhone, setAuthPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Passenger-only public registration fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [forgotNewPin, setForgotNewPin] = useState('');
  const [forgotConfirmPin, setForgotConfirmPin] = useState('');
  const [deviceEmailDetected, setDeviceEmailDetected] = useState(false);

  // Mobile OTP verification state
  const [otpPanelOpen, setOtpPanelOpen] = useState(false);
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regOtpHint, setRegOtpHint] = useState('');
  const [verifiedToken, setVerifiedToken] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  useEffect(() => {
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const rawCode = parseInt(params?.get('version_code') || process.env.NEXT_PUBLIC_APP_VERSION_CODE || '30', 10);
    const versionCode = Number.isFinite(rawCode) && rawCode > 0 ? rawCode : 30;
    const rawPlatform = (params?.get('platform') || '').trim().toLowerCase();
    const isIosUa = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    const winAny = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
    const webkitObj = winAny.webkit as { messageHandlers?: Record<string, unknown> } | undefined;
    const hasNativeBridge = Boolean(
      winAny.AndroidBridge ||
      winAny.DailyCabNativeBridge ||
      winAny.ReactNativeWebView ||
      webkitObj?.messageHandlers?.DailyCabNative ||
      webkitObj?.messageHandlers?.nativeBridge
    );
    const platform = (rawPlatform === 'android' || rawPlatform === 'ios')
      ? rawPlatform
      : (hasNativeBridge ? (isIosUa ? 'ios' : 'android') : 'web');
    api.getAppConfig(versionCode, platform).then(setAppConfig).catch(() => {});
    const t = setTimeout(() => setShowSplash(false), 2800);
    return () => clearTimeout(t);
  }, []);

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
        const cleanPhone = String(payload.phone).replace(/\D/g, '').slice(-10);
        if (cleanPhone) setAuthPhone((prev) => prev || cleanPhone);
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

  const resetToPhone = () => {
    setAuthStep('phone');
    setPassword('');
    setForgotNewPin('');
    setForgotConfirmPin('');
    setOtpPanelOpen(false);
    setRegOtpCode('');
    setRegOtpHint('');
    setVerifiedToken('');
    setOtpCooldown(0);
    setError('');
  };

  const startForgotPinFlow = () => {
    setOtpPanelOpen(false);
    setRegOtpCode('');
    setRegOtpHint('');
    setVerifiedToken('');
    setOtpCooldown(0);
    setForgotNewPin('');
    setForgotConfirmPin('');
    setError('');
    setAuthStep('forgot-otp');
  };

  const handlePhoneProceed = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{10}$/.test(authPhone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.checkPhone(authPhone);
      setOtpPanelOpen(false);
      setRegOtpCode('');
      setRegOtpHint('');
      setVerifiedToken('');
      setOtpCooldown(0);
      setPassword('');
      setAuthStep(res.exists ? 'pin' : 'otp');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach server to check mobile number.');
    } finally {
      setSubmitting(false);
    }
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
      const res = await api.login(authPhone, password);
      setSession(res.access_token, res.user);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach FastAPI server.');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async (purpose: 'signup' | 'forgot_pin' = 'signup') => {
    setError('');
    if (!/^\d{10}$/.test(authPhone)) {
      setError('Enter a valid 10-digit mobile number before generating OTP.');
      setAuthStep('phone');
      return;
    }
    setOtpSending(true);
    try {
      const res = await api.sendPhoneOtp(authPhone, purpose);
      setOtpPanelOpen(true);
      setRegOtpCode('');
      setVerifiedToken('');
      setOtpCooldown(30);
      setRegOtpHint(res.test_otp ? `Test OTP: ${res.test_otp}` : `OTP sent to +91 ${authPhone}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send mobile OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async (nextStep: 'signup' | 'forgot-reset' = 'signup') => {
    setError('');
    if (!/^\d{6}$/.test(regOtpCode)) {
      setError('Please enter all 6 digits of your mobile OTP.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.verifyPhoneOtp(authPhone, regOtpCode);
      setVerifiedToken(res.verification_token);
      setOtpPanelOpen(false);
      setOtpCooldown(0);
      setAuthStep(nextStep);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'OTP verification failed.');
      setRegOtpCode('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForgottenPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!verifiedToken) {
      setError('Please verify your 10-digit mobile number with OTP first.');
      setAuthStep('forgot-otp');
      return;
    }
    if (!/^\d{6}$/.test(forgotNewPin)) {
      setError('New PIN must be exactly 6 numeric digits.');
      return;
    }
    if (forgotNewPin !== forgotConfirmPin) {
      setError('New PIN and Confirm PIN do not match.');
      setForgotConfirmPin('');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.resetPinWithOtp({
        phone: authPhone,
        verification_token: verifiedToken,
        new_pin: forgotNewPin,
      });
      setSession(res.access_token, res.user);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset PIN.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{10}$/.test(authPhone)) {
      setError('Mobile number must be exactly 10 numeric digits.');
      setAuthStep('phone');
      return;
    }
    if (!verifiedToken) {
      setError('Please verify your 10-digit mobile number with OTP first.');
      setAuthStep('otp');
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
        phone: authPhone,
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
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-brand-blueDeep px-4 py-8 relative overflow-hidden">
      {showSplash && (
        <div
          style={{ background: 'radial-gradient(circle at center, #f4f2e6 0%, #eeecdf 100%)' }}
          className="fixed inset-0 z-50 flex items-center justify-center px-6"
        >
          <video
            src="/dailycab-splash.mp4"
            poster="/dailycab-splash-poster.jpg"
            autoPlay
            muted
            playsInline
            preload="auto"
            onEnded={() => setShowSplash(false)}
            ref={(el) => {
              if (el) el.playbackRate = 2.2;
            }}
            className="w-full max-w-md h-auto object-contain pointer-events-none"
          />
        </div>
      )}

      <div className="w-full max-w-md mx-auto space-y-5 relative z-10">
        <div className="flex flex-col items-center text-center">
          <img src="/dailycab-logo.jpg" alt="Daily Cab Logo" className="w-16 h-16 rounded-2xl object-cover border-2 border-blue-200 shadow-md mb-3" />
          <div className="font-bold text-2xl tracking-tight text-brand-blueDeep">daily cab</div>
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mt-0.5">
            Your Journey. Our Commitment.
          </div>
        </div>

        {/* Auth Card */}
        <div className="futuristic-card rounded-3xl p-6 sm:p-8 w-full">
              {authStep === 'phone' && (
                <form onSubmit={handlePhoneProceed} className="space-y-4">
                  <div>
                    <h2 className="font-bold text-xl text-brand-blueDeep">Sign In or Sign Up</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Enter your 10-digit mobile number and click Proceed.</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mobile Number</label>
                    <div className="flex items-center rounded-xl bg-slate-50 border border-blue-200 overflow-hidden focus-within:border-brand-blue">
                      <span className="px-3.5 py-3 text-xs font-bold text-slate-500 bg-slate-100 border-r border-blue-100 select-none">+91</span>
                      <input
                        type="tel"
                        autoComplete="tel-national"
                        inputMode="numeric"
                        pattern="\d{10}"
                        minLength={10}
                        maxLength={10}
                        required
                        value={authPhone}
                        onChange={(e) => {
                          setAuthPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                          setError('');
                        }}
                        placeholder="Enter 10-digit mobile number"
                        className="flex-1 min-w-0 px-3.5 py-3 bg-transparent text-sm text-slate-900 outline-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 rounded-xl btn-bio-electric font-bold text-sm uppercase tracking-wider disabled:opacity-60"
                  >
                    {submitting ? 'Checking...' : 'Proceed →'}
                  </button>

                  <p className="text-[11px] text-center text-slate-500 pt-1">
                    By continuing, you agree to our{' '}
                    <Link href="/privacy-policy" className="text-brand-blue font-semibold hover:underline">Privacy Policy</Link> &amp;{' '}
                    <Link href="/terms" className="text-brand-blue font-semibold hover:underline">Terms &amp; Conditions</Link>
                    {' '}•{' '}
                    <Link href="/about" className="text-brand-blue font-semibold hover:underline">About Us</Link>.
                  </p>
                </form>
              )}

              {authStep === 'pin' && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                      <span>+91 {authPhone}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">Registered</span>
                    </div>
                    <button type="button" onClick={resetToPhone} className="text-xs font-bold text-brand-blue hover:underline">
                      Change
                    </button>
                  </div>

                  <div>
                    <h2 className="font-bold text-xl text-brand-blueDeep">Welcome Back</h2>
                    <p className="text-xs text-slate-500">Enter your 6-digit PIN to sign in to DailyCab.</p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700">6-Digit PIN</label>
                      <button type="button" onClick={startForgotPinFlow} className="text-xs font-bold text-brand-blue hover:underline">
                        Forgot PIN?
                      </button>
                    </div>
                    <PinOtpInput value={password} onChange={setPassword} autoFocus ariaLabelPrefix="Login PIN digit" />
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
              )}

              {authStep === 'otp' && (
                <div className="space-y-4">
                  <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-bold text-brand-blueDeep">
                      <span>+91 {authPhone}</span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-brand-blue text-[10px]">New Number</span>
                    </div>
                    <button type="button" onClick={resetToPhone} className="text-xs font-bold text-brand-blue hover:underline">
                      Change
                    </button>
                  </div>

                  <div>
                    <h2 className="font-bold text-xl text-brand-blueDeep">Verify Mobile Number</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      This number is not registered yet. Generate a 6-digit OTP to continue to Sign Up.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={otpSending || otpCooldown > 0}
                    onClick={() => handleSendOtp('signup')}
                    className="w-full py-3 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold uppercase tracking-wider transition disabled:opacity-60"
                  >
                    {otpCooldown > 0 ? `Resend OTP (${otpCooldown}s)` : otpSending ? 'Generating OTP...' : otpPanelOpen ? 'Resend OTP' : 'Generate OTP'}
                  </button>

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
                        onClick={() => handleVerifyOtp('signup')}
                        className="w-full py-2.5 rounded-xl bg-brand-green hover:bg-brand-greenDark text-brand-blueDeep hover:text-white text-xs font-black uppercase tracking-wider transition disabled:opacity-60"
                      >
                        {submitting ? 'Verifying...' : 'Verify & Proceed to Sign Up →'}
                      </button>
                    </div>
                  )}

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}
                </div>
              )}

              {authStep === 'forgot-otp' && (
                <div className="space-y-4">
                  <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-bold text-brand-blueDeep">
                      <span>+91 {authPhone}</span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-brand-blue text-[10px]">Forgot PIN</span>
                    </div>
                    <button type="button" onClick={resetToPhone} className="text-xs font-bold text-brand-blue hover:underline">
                      Change
                    </button>
                  </div>

                  <div>
                    <h2 className="font-bold text-xl text-brand-blueDeep">Reset Forgotten PIN</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Verify your registered mobile number with a 6-digit OTP to create a new PIN.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={otpSending || otpCooldown > 0}
                    onClick={() => handleSendOtp('forgot_pin')}
                    className="w-full py-3 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold uppercase tracking-wider transition disabled:opacity-60"
                  >
                    {otpCooldown > 0 ? `Resend OTP (${otpCooldown}s)` : otpSending ? 'Generating OTP...' : otpPanelOpen ? 'Resend Reset OTP' : 'Generate Reset OTP'}
                  </button>

                  {otpPanelOpen && (
                    <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                        <span className="font-bold text-brand-blueDeep">Enter 6-Digit OTP</span>
                        {regOtpHint && <span className="font-semibold text-brand-blue">{regOtpHint}</span>}
                      </div>
                      <PinOtpInput value={regOtpCode} onChange={setRegOtpCode} compact autoFocus ariaLabelPrefix="Forgot PIN OTP digit" />
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleVerifyOtp('forgot-reset')}
                        className="w-full py-2.5 rounded-xl bg-brand-green hover:bg-brand-greenDark text-brand-blueDeep hover:text-white text-xs font-black uppercase tracking-wider transition disabled:opacity-60"
                      >
                        {submitting ? 'Verifying...' : 'Verify OTP & Reset PIN →'}
                      </button>
                    </div>
                  )}

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setOtpPanelOpen(false);
                        setAuthStep('pin');
                      }}
                      className="text-xs font-bold text-brand-blue hover:underline"
                    >
                      ← Back to 6-Digit PIN Sign In
                    </button>
                  </div>
                </div>
              )}

              {authStep === 'forgot-reset' && (
                <form onSubmit={handleResetForgottenPin} className="space-y-4">
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                      <span>+91 {authPhone}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">OTP Verified ✓</span>
                    </div>
                    <button type="button" onClick={resetToPhone} className="text-xs font-bold text-brand-blue hover:underline">
                      Change
                    </button>
                  </div>

                  <div>
                    <h2 className="font-bold text-xl text-brand-blueDeep">Create New 6-Digit PIN</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Set a new 6-digit numeric PIN for future logins.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">New 6-Digit PIN</label>
                    <PinOtpInput value={forgotNewPin} onChange={setForgotNewPin} autoFocus ariaLabelPrefix="New PIN digit" />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirm New 6-Digit PIN</label>
                    <PinOtpInput value={forgotConfirmPin} onChange={setForgotConfirmPin} ariaLabelPrefix="Confirm PIN digit" />
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 rounded-xl btn-bio-electric font-bold text-sm uppercase tracking-wider disabled:opacity-60"
                  >
                    {submitting ? 'Updating PIN...' : 'Reset PIN & Sign In ✓'}
                  </button>
                </form>
              )}

              {authStep === 'signup' && (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                      <span>+91 {authPhone}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">OTP Verified ✓</span>
                    </div>
                    <button type="button" onClick={resetToPhone} className="text-xs font-bold text-brand-blue hover:underline">
                      Change
                    </button>
                  </div>

                  <p className="text-xs text-slate-500">Complete your details &amp; create your 6-digit PIN.</p>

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
                      <CitySelect autoComplete="address-level2" value={regCity} onChange={setRegCity} />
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
                    {submitting ? 'Creating Account...' : 'Create Account'}
                  </button>
                </form>
              )}
        </div>
      </div>

      {!showSplash && appConfig && (appConfig.platform === 'android' || appConfig.platform === 'ios') && (appConfig.force_update || (appConfig.soft_update && !softDismissed)) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-950/60 backdrop-blur-sm p-4">
          <div className="futuristic-card rounded-3xl p-6 max-w-md w-full space-y-4">
            <div>
              <span className={`text-[11px] font-bold uppercase tracking-wider ${appConfig.force_update ? 'text-rose-700' : 'text-brand-blue'}`}>
                {appConfig.force_update ? 'Update Required' : 'App Update Notice'}
              </span>
              <h3 className="text-xl font-bold text-brand-blueDeep">
                {appConfig.force_update ? 'Please Update DailyCab' : 'New App Update Available'}
              </h3>
            </div>
            <p className="text-sm text-slate-700">{appConfig.update_message}</p>
            {appConfig.force_update ? (
              <a
                href={appConfig.store_url || appConfig.update_url || 'https://play.google.com/store/apps/details?id=in.co.dailycab'}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-center text-xs font-bold uppercase"
              >
                Update
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setSoftDismissed(true)}
                className="w-full py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase"
              >
                OK
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
