'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { ParcelBooking, SeatBooking } from '@/types';

export default function HelperWorkspace() {
  const { user, token } = useAuth();
  const [seats, setSeats] = useState<SeatBooking[]>([]);
  const [parcels, setParcels] = useState<ParcelBooking[]>([]);

  const loadData = useCallback(async () => {
    if (!token) return;
    const [bks, pcls] = await Promise.all([api.listSeatBookings(token), api.listParcels(token)]);
    setSeats(bks.filter((b) => b.status === 'approved' || b.status === 'shared_vendor'));
    setParcels(pcls.filter((p) => p.status === 'approved' || p.status === 'in_transit'));
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-brand-blueDeep">Dispatch Helper Manifest</h1>
        <p className="text-xs text-slate-600">Hub: {user?.assigned_hub || user?.city}</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-panel-dark rounded-2xl p-4 space-y-3">
          <h2 className="font-bold text-base text-brand-blue">Passengers to Board ({seats.length})</h2>
          {seats.map((b) => (
            <div key={b.id} className="p-3 rounded-xl bg-blue-50/50 border border-blue-200 flex justify-between items-center text-xs">
              <div>
                <div className="font-bold text-brand-blueDeep">{b.passenger_name} ({b.seats} Seats)</div>
                <div className="text-slate-600">{b.pickup_point} • {b.preferred_time}</div>
              </div>
              <button type="button" onClick={() => token && api.adminDecideSeat(token, b.id, 'completed', 'Boarded by helper').then(loadData)}
                className="px-3 py-1.5 rounded-lg bg-brand-blue text-white font-bold">
                Mark Boarded
              </button>
            </div>
          ))}
        </div>

        <div className="glass-panel-dark rounded-2xl p-4 space-y-3">
          <h2 className="font-bold text-base text-lime-900">Parcels ({parcels.length})</h2>
          {parcels.map((p) => (
            <div key={p.id} className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 flex justify-between items-center text-xs">
              <div>
                <div className="font-bold text-brand-blueDeep">{p.id} • {p.parcel_type}</div>
                <div className="text-slate-600">{p.source} → {p.destination}</div>
              </div>
              <button
                type="button"
                onClick={() => token && api.updateParcelStatus(token, p.id, p.status === 'approved' ? 'in_transit' : 'delivered').then(loadData)}
                className="px-3 py-1.5 rounded-lg btn-cab-green font-black"
              >
                {p.status === 'approved' ? 'Mark Loaded' : 'Mark Delivered'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
