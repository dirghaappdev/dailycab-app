'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function AuthPage() {
  const router = useRouter();
  const { user, loading, setSession } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Inclusive registration fields
  const [regRole, setRegRole] = useState<'passenger' | 'vendor' | 'helper'>('passenger');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regVehicleName, setRegVehicleName] = useState('');
  const [regVehicleNumber, setRegVehicleNumber] = useState('');
  const [regHub, setRegHub] = useState('');

  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [loading, user, router]);

  const fillDemo = (demoId: string) => {
    setMode('login');
    setIdentifier(demoId);
    setPassword('password123');
    setError('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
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
    setSubmitting(true);
    try {
      const res = await api.register({
        role: regRole,
        name: regName,
        phone: regPhone,
        email: regEmail,
        city: regCity,
        password: regPassword,
        vehicle_name: regRole === 'vendor' ? regVehicleName : undefined,
        vehicle_number: regRole === 'vendor' ? regVehicleNumber : undefined,
        assigned_hub: regRole === 'helper' ? regHub : undefined,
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
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-brand-blue">Quick Demo Accounts</span>
                <span className="text-slate-500">Password: <code className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">password123</code></span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button type="button" onClick={() => fillDemo('9876543210')} className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-brand-blue text-xs font-bold">
                  Passenger
                </button>
                <button type="button" onClick={() => fillDemo('9529657004')} className="px-3 py-2 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold">
                  Admin
                </button>
                <button type="button" onClick={() => fillDemo('9123456780')} className="px-3 py-2 rounded-xl bg-brand-greenLight hover:bg-lime-200 border border-lime-300 text-lime-900 text-xs font-bold">
                  Vendor
                </button>
                <button type="button" onClick={() => fillDemo('9988776655')} className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold">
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
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. 9876543210 or email@domain.com"
                      className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900"
                    />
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
                    <h2 className="font-bold text-xl text-brand-blueDeep">Join DailyCab</h2>
                    <p className="text-xs text-slate-500">Inclusive onboarding for commuters &amp; partners.</p>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(['passenger', 'vendor', 'helper'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRegRole(r)}
                        className={`p-2.5 rounded-xl border text-xs font-bold capitalize transition ${
                          regRole === r
                            ? 'border-brand-blue bg-blue-50 text-brand-blueDeep'
                            : 'border-blue-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="text" required value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Full Name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                    <input type="tel" required value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="Mobile Number"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="Email Address"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                    <input type="text" required value={regCity} onChange={(e) => setRegCity(e.target.value)} placeholder="City"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                  </div>

                  {regRole === 'vendor' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input type="text" value={regVehicleName} onChange={(e) => setRegVehicleName(e.target.value)} placeholder="Vehicle Name"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-sm text-slate-900" />
                      <input type="text" value={regVehicleNumber} onChange={(e) => setRegVehicleNumber(e.target.value)} placeholder="Reg Number (MH 17...)"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-sm text-slate-900" />
                    </div>
                  )}

                  {regRole === 'helper' && (
                    <input type="text" value={regHub} onChange={(e) => setRegHub(e.target.value)} placeholder="Assigned Hub (e.g. Shrirampur Stand)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sm text-slate-900" />
                  )}

                  <input type="password" required minLength={4} value={regPassword} onChange={(e) => setRegPassword(e.target.value)} placeholder="Password (min 4 chars)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />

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
