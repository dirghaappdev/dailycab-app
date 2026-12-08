'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import PassengerWorkspace from '@/components/passenger/PassengerWorkspace';
import AdminWorkspace from '@/components/admin/AdminWorkspace';
import VendorWorkspace from '@/components/vendor/VendorWorkspace';
import HelperWorkspace from '@/components/helper/HelperWorkspace';
import SettingsPanel from '@/components/shared/SettingsPanel';

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('');
  const [mobilePreview, setMobilePreview] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/');
    }
  }, [loading, user, router]);

  const navItems = useMemo(() => {
    if (!user) return [];
    if (user.role === 'superadmin' || user.role === 'admin') {
      const items = [
        { id: 'overview', label: 'Analytics' },
        { id: 'rides', label: 'Post & Rides' },
        { id: 'requests', label: 'Bookings' },
        { id: 'rules', label: 'Rules & Rates' },
        { id: 'settings', label: 'Settings' },
      ];
      if (user.role === 'superadmin') {
        items.splice(3, 0, { id: 'users', label: 'Users & Roles' });
      }
      return items;
    }
    if (user.role === 'vendor') {
      return [
        { id: 'shared', label: 'Shared Rides' },
        { id: 'vendor-analytics', label: 'Earnings' },
        { id: 'settings', label: 'Settings' },
      ];
    }
    if (user.role === 'helper') {
      return [
        { id: 'manifest', label: 'Manifest' },
        { id: 'settings', label: 'Settings' },
      ];
    }
    return [
      { id: 'search', label: 'Book Ride' },
      { id: 'parcel', label: 'Send Parcel' },
      { id: 'bookings', label: 'My Trips' },
      { id: 'analytics', label: 'Savings' },
      { id: 'settings', label: 'Settings' },
    ];
  }, [user]);

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((n) => n.id === activeTab)) {
      setActiveTab(navItems[0].id);
    }
  }, [navItems, activeTab]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-brand-blue font-semibold text-sm">
        Loading DailyCab workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className={mobilePreview ? 'max-w-[430px] mx-auto my-4 rounded-3xl border-4 border-brand-blue overflow-hidden shadow-2xl bg-slate-50' : 'min-h-screen flex flex-col'}>
        {/* Top App Bar (Option 1: Azure Blue + Official Logo + Logo Leaf Green) */}
        <header className="sticky top-0 z-40 bg-brand-blue text-white border-b-4 border-brand-green px-4 sm:px-6 h-16 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <img src="/dailycab-logo.jpg" alt="Daily Cab Logo" className="w-10 h-10 rounded-xl object-cover border border-white/60 shadow-sm" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-lg text-white">daily cab</span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-brand-green text-brand-blueDeep">
                  {user.role}
                </span>
              </div>
              <div className="text-[11px] text-blue-100">{user.name} • {user.phone}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobilePreview((v) => !v)}
              className="hidden lg:inline-flex px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white"
            >
              {mobilePreview ? 'Desktop View' : 'Mobile View'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-xs font-black text-white"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 flex max-w-7xl w-full mx-auto">
          {!mobilePreview && (
            <aside className="hidden md:flex flex-col w-60 shrink-0 border-r border-blue-100 bg-white p-4 justify-between">
              <nav className="space-y-1.5">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                      activeTab === item.id
                        ? 'bg-brand-blue text-white shadow-sm'
                        : 'text-slate-600 hover:text-brand-blue hover:bg-blue-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>

              <div className="pt-4 border-t border-blue-100 text-[11px] text-slate-500 space-y-1.5">
                <div>Version <span className="font-mono text-brand-blue font-bold">v2.0.0</span></div>
                <div className="flex gap-2 font-semibold text-brand-blue">
                  <Link href="/policies/privacy" className="hover:underline">Privacy</Link>
                  <span className="text-slate-300">•</span>
                  <Link href="/policies/about" className="hover:underline">About</Link>
                </div>
              </div>
            </aside>
          )}

          <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 min-w-0">
            {activeTab === 'settings' ? (
              <SettingsPanel />
            ) : user.role === 'passenger' ? (
              <PassengerWorkspace activeTab={activeTab} onTabChange={setActiveTab} />
            ) : user.role === 'admin' || user.role === 'superadmin' ? (
              <AdminWorkspace activeTab={activeTab} />
            ) : user.role === 'vendor' ? (
              <VendorWorkspace activeTab={activeTab} />
            ) : (
              <HelperWorkspace />
            )}
          </main>
        </div>

        {/* Mobile Bottom Tab Bar */}
        <nav className={`${mobilePreview ? 'flex' : 'md:hidden flex'} sticky bottom-0 z-40 bg-white border-t-2 border-blue-100 px-2 py-2 justify-around`}>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-2 py-1 text-[11px] font-bold ${
                activeTab === item.id ? 'text-brand-blue' : 'text-slate-500'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
