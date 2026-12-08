'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api, formatCurrency } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { SeatBooking, VendorAnalytics } from '@/types';

interface Props {
  activeTab: string;
}

export default function VendorWorkspace({ activeTab }: Props) {
  const { user, token } = useAuth();
  const [sharedBookings, setSharedBookings] = useState<SeatBooking[]>([]);
  const [analytics, setAnalytics] = useState<VendorAnalytics | null>(null);

  const loadData = useCallback(async () => {
    if (!token) return;
    const [bks, ana] = await Promise.all([
      api.listSeatBookings(token),
      api.getVendorAnalytics(token),
    ]);
    setSharedBookings(bks);
    setAnalytics(ana);
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateTripStatus = async (bookingId: string, nextStatus: string) => {
    if (!token) return;
    await api.vendorUpdateStatus(token, bookingId, nextStatus);
    await loadData();
  };

  return (
    <div className="space-y-6">
      {activeTab === 'shared' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-black text-brand-blueDeep">Admin-Shared Rides &amp; Pickups</h1>
              <p className="text-xs text-slate-600">Pick up and drop passengers shared with you by DailyCab Admin.</p>
            </div>
            {user?.vehicle_name && (
              <span className="px-3 py-1.5 rounded-xl bg-brand-greenLight border border-lime-300 text-lime-900 text-xs font-bold">
                {user.vehicle_name} ({user.vehicle_number})
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {sharedBookings.map((b) => (
              <div key={b.id} className="glass-panel-dark rounded-2xl p-4 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[11px] font-mono text-slate-600">{b.id}</span>
                    <div className="font-bold text-brand-blueDeep">{b.passenger_name} • {b.seats} Seat(s)</div>
                    <div className="text-xs text-brand-blue font-semibold">{b.ride_source} → {b.ride_destination} ({b.ride_date} • {b.preferred_time})</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-brand-greenLight border border-lime-300 text-lime-900 text-[10px] font-bold uppercase">
                    {(b.vendor_status || 'accepted').replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  Pickup: <strong className="text-slate-900">{b.pickup_point}</strong> → Drop: <strong className="text-slate-900">{b.drop_point}</strong><br />
                  Fare: {formatCurrency(b.total_amount)} • Paid to Admin: <strong className="text-lime-900">{formatCurrency(b.vendor_settlement_to_admin)}</strong> • Net: <strong className="text-brand-blue">{formatCurrency(b.total_amount - b.vendor_settlement_to_admin)}</strong>
                </div>
                <div className="flex flex-wrap gap-2 text-xs pt-2 border-t border-blue-200">
                  <a href={`tel:${b.passenger_phone}`} className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-brand-blue font-bold">Call Passenger</a>
                  {b.vendor_status === 'accepted' && (
                    <button type="button" onClick={() => updateTripStatus(b.id, 'picked_up')} className="px-3 py-1.5 rounded-lg btn-cab-green font-black">Mark Picked Up</button>
                  )}
                  {b.vendor_status === 'picked_up' && (
                    <button type="button" onClick={() => updateTripStatus(b.id, 'dropped')} className="px-3 py-1.5 rounded-lg bg-brand-blue text-white font-bold">Mark Dropped</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'vendor-analytics' && analytics && (
        <div className="space-y-6">
          <h1 className="text-2xl font-black text-brand-blueDeep">Vendor Earnings &amp; Settlement</h1>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="futuristic-card rounded-2xl p-5">
              <div className="text-xs text-slate-600">Seats Transported for Admin</div>
              <div className="text-3xl font-black text-brand-blueDeep">{analytics.seats_transported}</div>
            </div>
            <div className="futuristic-card rounded-2xl p-5 bg-emerald-50/70 border-emerald-200">
              <div className="text-xs text-lime-900">Cost Paid to Admin</div>
              <div className="text-3xl font-black text-lime-900">{formatCurrency(analytics.cost_paid_to_admin)}</div>
            </div>
            <div className="rounded-2xl p-5 bg-brand-blue text-white shadow-lg border-b-4 border-brand-green">
              <div className="text-xs text-sky-50">Net Vendor Earnings</div>
              <div className="text-3xl font-black text-brand-greenLight">{formatCurrency(analytics.net_earnings)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
