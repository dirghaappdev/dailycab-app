'use client';

import React, { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { AppNotification } from '@/types';

export interface PromoOfferBanner {
  title: string;
  body: string;
  promoCode?: string;
}

interface Props {
  notifications: AppNotification[];
  onRefresh: () => Promise<void>;
  onNavigateTab: (tabId: string, offer?: PromoOfferBanner | null) => void;
  onBack: () => void;
}

function isOfferNotification(n: AppNotification): boolean {
  const et = (n.eventType || '').toLowerCase();
  return et === 'offer_promo' || et === 'promo_offer' || Boolean(n.data && n.data.promoCode);
}

export default function NotificationsPanel({ notifications, onRefresh, onNavigateTab, onBack }: Props) {
  const { user, token } = useAuth();
  const [filter, setFilter] = useState<'all' | 'unread' | 'read' | 'offers' | 'updates'>('all');
  const [localReadIds, setLocalReadIds] = useState<Record<string, boolean>>({});
  const [selectedNotification, setSelectedNotification] = useState<AppNotification | null>(null);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [offerTitle, setOfferTitle] = useState('');
  const [offerBody, setOfferBody] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [targetTab, setTargetTab] = useState<'search' | 'parcel'>('search');
  const [statusMsg, setStatusMsg] = useState('');

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const normalizedList = notifications.map((n) => (localReadIds[n.id] ? { ...n, isRead: true } : n));
  const unreadCount = normalizedList.filter((n) => !n.isRead).length;
  const readCount = normalizedList.length - unreadCount;

  const filtered = normalizedList.filter((n) => {
    if (filter === 'unread') return !n.isRead;
    if (filter === 'read') return Boolean(n.isRead);
    if (filter === 'offers') return isOfferNotification(n);
    if (filter === 'updates') return !isOfferNotification(n);
    return true;
  });

  const resolveDestination = (n: AppNotification) => {
    const et = (n.eventType || '').toLowerCase();
    const role = user?.role || 'passenger';
    const dataTab = typeof n.data?.targetTab === 'string' ? n.data.targetTab : '';

    if (isOfferNotification(n)) {
      const tab = role === 'passenger' ? (dataTab === 'parcel' ? 'parcel' : 'search') : 'overview';
      return { tab, cta: tab === 'parcel' ? 'Claim on Parcel Booking' : 'View Offer & Book Ride' };
    }
    if (et.includes('parcel')) {
      if (role === 'passenger') return { tab: 'bookings', cta: 'View My Parcels' };
      if (role === 'admin' || role === 'superadmin') return { tab: 'requests', cta: 'Open Parcel Requests' };
      if (role === 'vendor') return { tab: 'shared', cta: 'View Assigned Trips' };
      return { tab: 'manifest', cta: 'Open Manifest' };
    }
    if (et.includes('seat') || et.includes('booking') || et.includes('vendor')) {
      if (role === 'passenger') return { tab: 'bookings', cta: 'View My Trips' };
      if (role === 'admin' || role === 'superadmin') return { tab: 'requests', cta: 'Review Bookings' };
      if (role === 'vendor') return { tab: 'shared', cta: 'View Shared Rides' };
      return { tab: 'manifest', cta: 'Open Manifest' };
    }
    return { tab: dataTab || (role === 'passenger' ? 'search' : 'overview'), cta: 'Open Screen' };
  };

  const markOneRead = async (n: AppNotification) => {
    if (n.isRead) return;
    setLocalReadIds((prev) => ({ ...prev, [n.id]: true }));
    if (token) {
      await api.markNotificationsRead(token, n.id).catch(() => {});
      await onRefresh();
    }
  };

  const handleClickNotification = async (n: AppNotification) => {
    setSelectedNotification({ ...n, isRead: true });
    await markOneRead(n);
  };

  const handleNavigateFromNotification = (n: AppNotification) => {
    const { tab } = resolveDestination(n);
    const code = typeof n.data?.promoCode === 'string' ? n.data.promoCode : (n.referenceId || '');
    setSelectedNotification(null);
    onNavigateTab(
      tab,
      isOfferNotification(n) ? { title: n.title, body: n.body, promoCode: code || undefined } : null
    );
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    const allIds: Record<string, boolean> = {};
    normalizedList.forEach((n) => { allIds[n.id] = true; });
    setLocalReadIds((prev) => ({ ...prev, ...allIds }));
    await api.markNotificationsRead(token);
    setStatusMsg('All notifications marked as read.');
    await onRefresh();
  };

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    await api.sendOfferNotification(token, {
      title: offerTitle,
      body: offerBody,
      promo_code: promoCode.toUpperCase() || undefined,
      target_tab: targetTab,
    });
    setOfferModalOpen(false);
    setOfferTitle('');
    setOfferBody('');
    setPromoCode('');
    setStatusMsg('Offer notification sent!');
    await onRefresh();
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack}
            className="w-9 h-9 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-brand-blueDeep flex items-center justify-center shrink-0">
            ←
          </button>
          <div>
            <h1 className="text-2xl font-black text-brand-blueDeep flex items-center gap-2">
              <span>Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-brand-green text-brand-blueDeep text-xs font-black">
                  {unreadCount} New
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-600">Tap any notification to go directly to the matching screen.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <button type="button" onClick={() => setOfferModalOpen(true)}
              className="px-3.5 py-2 rounded-xl btn-cab-green text-xs font-black">
              Send Offer
            </button>
          )}
          {unreadCount > 0 && (
            <button type="button" onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-brand-blue">
              Mark all read
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-semibold text-emerald-900">
          {statusMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All (${normalizedList.length})` },
          { id: 'unread', label: `Unread (${unreadCount})` },
          { id: 'read', label: `Read (${readCount})` },
          { id: 'offers', label: 'Offers' },
          { id: 'updates', label: 'Trips & Updates' },
        ].map((f) => (
          <button key={f.id} type="button" onClick={() => setFilter(f.id as typeof filter)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
              filter === f.id ? 'bg-brand-blue text-white shadow-sm' : 'bg-white text-slate-600 border border-blue-200'
            }`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="futuristic-card rounded-3xl p-8 text-center space-y-1.5">
            <div className="font-bold text-base text-brand-blueDeep">You&apos;re all caught up</div>
            <p className="text-xs text-slate-500">
              Ride confirmations, parcel updates, and special offers available for your account will appear here.
            </p>
          </div>
        ) : (
          filtered.map((n) => {
            const isOffer = isOfferNotification(n);
            const code = typeof n.data?.promoCode === 'string' ? n.data.promoCode : (isOffer ? n.referenceId : '');
            return (
              <div key={n.id} role="button" tabIndex={0} onClick={() => handleClickNotification(n)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClickNotification(n); } }}
                className={`w-full text-left rounded-2xl p-4 border cursor-pointer transition flex items-start justify-between gap-3 hover:border-brand-blue ${
                  isOffer
                    ? (n.isRead ? 'bg-amber-50/40 border-amber-200 opacity-85' : 'bg-emerald-50 border-emerald-300 border-l-4 border-l-brand-green shadow-sm')
                    : (n.isRead ? 'bg-white border-blue-100 opacity-85' : 'bg-blue-50/70 border-blue-300 border-l-4 border-l-brand-blue shadow-sm')
                }`}>
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`${n.isRead ? 'font-semibold text-slate-700' : 'font-bold text-brand-blueDeep'} text-sm`}>{n.title}</span>
                    {isOffer && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase">Offer</span>}
                    {!n.isRead ? (
                      <span className="px-2 py-0.5 rounded-full bg-brand-blue text-white text-[10px] font-bold">Unread</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-semibold">Read ✓</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{n.body}</p>
                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      {code && (
                        <span className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 font-mono text-[11px] font-bold text-emerald-900">
                          Code: {code}
                        </span>
                      )}
                      {!n.isRead && (
                        <button type="button" onClick={(e) => { e.stopPropagation(); markOneRead(n); }}
                          className="px-2.5 py-0.5 rounded-lg bg-white border border-blue-200 text-[11px] font-bold text-brand-blue">
                          Mark read
                        </button>
                      )}
                    </div>
                    <span className="text-[11px] font-bold text-brand-blue">View &amp; Open →</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {selectedNotification && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4" onClick={() => setSelectedNotification(null)}>
          <div className="futuristic-card rounded-3xl p-6 max-w-md w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                  Marked Read ✓
                </span>
                <h3 className="text-lg font-bold text-brand-blueDeep mt-1">{selectedNotification.title}</h3>
              </div>
              <button type="button" onClick={() => setSelectedNotification(null)} className="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep font-bold">✕</button>
            </div>
            <div className="rounded-2xl p-4 bg-slate-50 border border-blue-100 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {selectedNotification.body}
            </div>
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={() => setSelectedNotification(null)}
                className="px-4 py-2.5 rounded-xl bg-blue-50 text-xs font-bold text-brand-blue">
                Close
              </button>
              <button type="button" onClick={() => handleNavigateFromNotification(selectedNotification)}
                className="flex-1 py-2.5 rounded-xl btn-bio-electric text-xs font-bold uppercase">
                {resolveDestination(selectedNotification).cta} →
              </button>
            </div>
          </div>
        </div>
      )}

      {offerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4">
          <form onSubmit={handleSendOffer} className="futuristic-card rounded-3xl p-6 max-w-md w-full space-y-3.5">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-brand-blueDeep">Send Offer Notification</h3>
              <button type="button" onClick={() => setOfferModalOpen(false)}>✕</button>
            </div>
            <input type="text" required value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)}
              placeholder="Offer Title (e.g. ₹100 Off Next Ride)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
            <textarea rows={2} required value={offerBody} onChange={(e) => setOfferBody(e.target.value)}
              placeholder="Offer details..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
            <div className="grid grid-cols-2 gap-2.5">
              <input type="text" value={promoCode} onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Promo Code (Optional)"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-sm font-mono uppercase text-slate-900" />
              <select value={targetTab} onChange={(e) => setTargetTab(e.target.value as 'search' | 'parcel')}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                <option value="search">Book Ride Screen</option>
                <option value="parcel">Send Parcel Screen</option>
              </select>
            </div>
            <button type="submit" className="w-full py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
              Send Offer
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
