'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function SettingsPanel() {
  const { user, token, refreshUser, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [city, setCity] = useState(user?.city || '');
  const [vehicleName, setVehicleName] = useState(user?.vehicle_name || '');
  const [vehicleNumber, setVehicleNumber] = useState(user?.vehicle_number || '');
  const [message, setMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!user || !token) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    try {
      await api.updateMe(token, {
        name,
        phone,
        email,
        city,
        vehicle_name: user.role === 'vendor' ? vehicleName : undefined,
        vehicle_number: user.role === 'vendor' ? vehicleNumber : undefined,
      });
      await refreshUser();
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
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-black text-brand-blueDeep">Account &amp; App Settings</h1>
        <p className="text-xs text-slate-600">Edit profile, review policies, or delete your account.</p>
      </div>

      <form onSubmit={handleSave} className="futuristic-card rounded-3xl p-6 space-y-4">
        <h2 className="font-bold text-lg text-brand-blueDeep">Edit Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
            <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
            <input type="text" required value={city} onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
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
        {message && <div className="text-xs font-semibold text-brand-blue">{message}</div>}
        <button type="submit" className="px-5 py-2.5 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
          Save Profile Changes
        </button>
      </form>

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

      <div className="rounded-3xl p-5 bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-base text-rose-800">Delete Profile</h3>
          <p className="text-xs text-rose-700/80">Permanently delete your account from PostgreSQL.</p>
        </div>
        {!confirmDelete ? (
          <button type="button" onClick={() => setConfirmDelete(true)}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase">
            Delete Profile
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setConfirmDelete(false)} className="px-3 py-2 rounded-xl bg-blue-50 text-brand-blue text-xs font-bold">Cancel</button>
            <button type="button" onClick={handleDelete} className="px-4 py-2 rounded-xl bg-rose-600 text-xs font-bold text-white">Confirm Delete</button>
          </div>
        )}
      </div>
    </div>
  );
}
