'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import PinOtpInput from '@/components/PinOtpInput';
import CitySelect from '@/components/CitySelect';

const DEFAULT_SHARE_TITLE = 'DailyCab — Daily Cab & Parcel App';
const DEFAULT_SHARE_MESSAGE =
  'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!';
const DEFAULT_SHARE_URL = 'https://dailycab.co.in';

export default function SettingsPanel() {
  const { user, token, refreshUser, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [city, setCity] = useState(user?.city || '');
  const [vehicleName, setVehicleName] = useState(user?.vehicle_name || '');
  const [vehicleNumber, setVehicleNumber] = useState(user?.vehicle_number || '');
  const [message, setMessage] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [activeModal, setActiveModal] = useState<'none' | 'profile' | 'account'>('none');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [shareTitle, setShareTitle] = useState(DEFAULT_SHARE_TITLE);
  const [shareMessage, setShareMessage] = useState(DEFAULT_SHARE_MESSAGE);
  const [shareUrl, setShareUrl] = useState(DEFAULT_SHARE_URL);

  useEffect(() => {
    api.getAppConfig(30, 'web')
      .then((cfg) => {
        if (cfg.share_app_title) setShareTitle(cfg.share_app_title);
        if (cfg.share_app_message) setShareMessage(cfg.share_app_message);
        if (cfg.share_app_url) setShareUrl(cfg.share_app_url);
      })
      .catch(() => {});
  }, []);

  if (!user || !token) return null;

  const handleShareIntent = async () => {
    setMessage('');
    const cfg = await api.getAppConfig(30, 'web').catch(() => null);
    const title = (cfg?.share_app_title || shareTitle || DEFAULT_SHARE_TITLE).trim();
    const text = (cfg?.share_app_message || shareMessage || DEFAULT_SHARE_MESSAGE).trim();
    const url = (cfg?.share_app_url || shareUrl || DEFAULT_SHARE_URL).trim();
    const fullText = url && !text.includes(url) ? `${text}\n${url}` : text;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share(text.includes(url) ? { title, text: fullText } : { title, text, url });
        return;
      }
      await navigator.clipboard.writeText(fullText);
      setMessage('Share message & link copied to clipboard. Select Teams, WhatsApp, or any contact app to send.');
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(fullText);
        setMessage('Share message & link copied to clipboard. Select Teams, WhatsApp, or any contact app to send.');
      } catch {
        setMessage('Device share sheet is unavailable in this browser.');
      }
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg('');
    if (!/^\d{6}$/.test(currentPin) || !/^\d{6}$/.test(newPin)) {
      setPinMsg('Both current and new PINs must be 6 numeric digits.');
      return;
    }
    try {
      await api.changePin(token, currentPin, newPin);
      setCurrentPin('');
      setNewPin('');
      setPinMsg('6-digit PIN updated successfully.');
    } catch (err) {
      setPinMsg(err instanceof ApiError ? err.message : 'Failed to update PIN.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    try {
      await api.updateMe(token, {
        name,
        phone: user.phone,
        email,
        city,
        vehicle_name: user.role === 'vendor' ? vehicleName : undefined,
        vehicle_number: user.role === 'vendor' ? vehicleNumber : undefined,
      });
      await refreshUser();
      setActiveModal('none');
      setMessage('Profile saved successfully.');
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : 'Failed to update profile.');
    }
  };

  const handleDelete = async () => {
    await api.deleteMe(token);
    logout();
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-black text-brand-blueDeep">Settings</h1>
        <p className="text-xs text-slate-600">Manage your profile, account security, policies, and app info.</p>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
          {message}
        </div>
      )}

      {/* Compact Settings Navigation Rows */}
      <div className="futuristic-card rounded-3xl p-5 sm:p-6 divide-y divide-blue-100 text-sm">
        <button
          type="button"
          onClick={() => { setMessage(''); setActiveModal('profile'); }}
          className="w-full py-3.5 first:pt-1 flex items-center justify-between text-left hover:text-brand-blue transition"
        >
          <span>
            <span className="block font-bold text-brand-blueDeep">Edit Profile</span>
            <span className="block text-xs text-slate-500">{user.name} • {user.phone}</span>
          </span>
          <span className="text-slate-400">→</span>
        </button>
        <button
          type="button"
          onClick={() => { setPinMsg(''); setConfirmDelete(false); setActiveModal('account'); }}
          className="w-full py-3.5 flex items-center justify-between text-left hover:text-brand-blue transition"
        >
          <span>
            <span className="block font-bold text-brand-blueDeep">Account</span>
            <span className="block text-xs text-slate-500">Change PIN, Logout, Delete Account</span>
          </span>
          <span className="text-slate-400">→</span>
        </button>
        <button
          type="button"
          onClick={handleShareIntent}
          className="w-full py-3.5 last:pb-1 flex items-center justify-between text-left hover:text-brand-blue transition"
        >
          <span>
            <span className="block font-bold text-brand-blueDeep">Share App</span>
            <span className="block text-xs text-slate-500">Share DailyCab with a contact using auto-filled invite</span>
          </span>
          <span className="text-slate-400">→</span>
        </button>
      </div>

      <div className="glass-panel-dark rounded-3xl p-6 space-y-3">
        <h2 className="font-bold text-lg text-brand-blueDeep">Policies &amp; Version</h2>
        <div className="divide-y divide-blue-100 text-sm">
          <Link href="/policies/privacy" className="py-3 flex justify-between hover:text-brand-blue">
            <span>Privacy Policy (/policies/privacy)</span>
            <span>→</span>
          </Link>
          <Link href="/policies/about" className="py-3 flex justify-between hover:text-brand-blue">
            <span>About Us (/policies/about)</span>
            <span>→</span>
          </Link>
          <Link href="/policies/terms" className="py-3 flex justify-between hover:text-brand-blue">
            <span>Terms of Service (/policies/terms)</span>
            <span>→</span>
          </Link>
          <div className="py-3 flex justify-between text-xs text-slate-600">
            <span>Application Version</span>
            <span className="font-mono font-bold text-brand-blue">v2.0.0 (Build 2026.12.01)</span>
          </div>
        </div>
      </div>

      {activeModal === 'profile' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4">
          <form onSubmit={handleSave} className="futuristic-card rounded-3xl p-6 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <h3 className="text-xl font-bold text-brand-blueDeep">Edit Profile</h3>
              <button type="button" onClick={() => setActiveModal('none')} className="text-slate-600 hover:text-brand-blue">✕</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                <input type="tel" readOnly disabled value={phone}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm text-slate-500 cursor-not-allowed" />
                <span className="block text-[10px] text-slate-500 mt-0.5">Verified mobile number cannot be changed.</span>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <CitySelect value={city} onChange={setCity} />
              </div>
              {user.role === 'vendor' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-lime-900 mb-1">Vehicle Name</label>
                    <input type="text" value={vehicleName} onChange={(e) => setVehicleName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-lime-300 text-sm text-slate-900" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-lime-900 mb-1">Vehicle Number</label>
                    <input type="text" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-lime-300 text-sm text-slate-900" />
                  </div>
                </>
              )}
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setActiveModal('none')} className="flex-1 py-2.5 rounded-xl bg-blue-50 text-xs font-bold text-brand-blue">Cancel</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">Save Profile</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'account' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4">
          <div className="futuristic-card rounded-3xl p-6 max-w-lg w-full space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <h3 className="text-xl font-bold text-brand-blueDeep">Account</h3>
              <button type="button" onClick={() => setActiveModal('none')} className="text-slate-600 hover:text-brand-blue">✕</button>
            </div>

            <form onSubmit={handleChangePin} className="space-y-3.5 pb-4 border-b border-blue-100">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600">Change 6-Digit PIN</div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Current 6-Digit PIN</label>
                  <PinOtpInput value={currentPin} onChange={setCurrentPin} compact ariaLabelPrefix="Current PIN digit" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">New 6-Digit PIN</label>
                  <PinOtpInput value={newPin} onChange={setNewPin} compact ariaLabelPrefix="New PIN digit" />
                </div>
              </div>
              {pinMsg && <div className="text-xs font-semibold text-brand-blue">{pinMsg}</div>}
              <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white font-bold text-xs uppercase tracking-wider">
                Update PIN
              </button>
            </form>

            <div className="flex items-center justify-between gap-3 pb-4 border-b border-blue-100">
              <div>
                <h4 className="font-bold text-sm text-brand-blueDeep">Sign Out</h4>
                <p className="text-xs text-slate-500">Sign out of your DailyCab session.</p>
              </div>
              <button type="button" onClick={logout}
                className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-sm shadow-red-600/20 font-bold text-xs uppercase tracking-wider transition">
                Logout
              </button>
            </div>

            {user.role !== 'superadmin' ? (
              <div className="rounded-2xl p-4 bg-rose-50 border border-rose-200 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-sm text-rose-800">Delete Account</h4>
                  <p className="text-xs text-rose-700/80">Permanently delete your account.</p>
                </div>
                {!confirmDelete ? (
                  <button type="button" onClick={() => setConfirmDelete(true)}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 font-bold text-xs uppercase transition">
                    Delete
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setConfirmDelete(false)} className="px-3 py-2 rounded-xl bg-blue-50 text-brand-blue text-xs font-bold">Cancel</button>
                    <button type="button" onClick={handleDelete} className="px-4 py-2 rounded-xl bg-rose-600 text-xs font-bold text-white">Confirm</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl p-3.5 bg-blue-50 border border-blue-200 text-xs text-brand-blueDeep">
                <strong>Super Admin Protection:</strong> The primary Super Admin account cannot be self-deleted.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
