'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api, formatCurrency } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { AdminAnalytics, BackendConfig, ParcelBooking, Ride, SeatBooking, User } from '@/types';

interface Props {
  activeTab: string;
}

export default function AdminWorkspace({ activeTab }: Props) {
  const { token } = useAuth();
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [rides, setRides] = useState<Ride[]>([]);
  const [seatBookings, setSeatBookings] = useState<SeatBooking[]>([]);
  const [parcels, setParcels] = useState<ParcelBooking[]>([]);
  const [vendors, setVendors] = useState<User[]>([]);
  const [config, setConfig] = useState<BackendConfig | null>(null);
  const [toast, setToast] = useState('');

  // Post Ride Form
  const [rideDate, setRideDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [departureTime, setDepartureTime] = useState('07:00');
  const [source, setSource] = useState('Shrirampur');
  const [destination, setDestination] = useState('Pune (Shivajinagar)');
  const [vehicleName, setVehicleName] = useState('Maruti Ertiga AC');
  const [capacity, setCapacity] = useState(6);
  const [pricePerSeat, setPricePerSeat] = useState(550);
  const [parcelEnabled, setParcelEnabled] = useState(true);

  // Share-to-vendor modal
  const [shareBooking, setShareBooking] = useState<SeatBooking | null>(null);
  const [selectedVendorId, setSelectedVendorId] = useState('');
  const [feePerSeat, setFeePerSeat] = useState(120);

  // Rules editor
  const [bookingRulesText, setBookingRulesText] = useState('');
  const [parcelRulesText, setParcelRulesText] = useState('');

  const loadAll = useCallback(async () => {
    if (!token) return;
    const [ana, rds, bks, pcls, vends, cfg] = await Promise.all([
      api.getAdminAnalytics(token),
      api.searchRides({ include_past: true }),
      api.listSeatBookings(token),
      api.listParcels(token),
      api.listVendors(token),
      api.getRules(),
    ]);
    setAnalytics(ana);
    setRides(rds);
    setSeatBookings(bks);
    setParcels(pcls);
    setVendors(vends);
    setConfig(cfg);
    setBookingRulesText(cfg.booking_rules.join('\n'));
    setParcelRulesText(cfg.parcel_rules.join('\n'));
    if (vends.length > 0 && !selectedVendorId) {
      setSelectedVendorId(vends[0].id);
    }
  }, [token, selectedVendorId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    await api.createRide(token, {
      ride_date: rideDate,
      departure_time: departureTime,
      source,
      destination,
      vehicle_name: vehicleName,
      capacity,
      price_per_seat: pricePerSeat,
      parcel_enabled: parcelEnabled,
      notes: '',
    });
    setToast('Ride published!');
    await loadAll();
  };

  const handleShareVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !shareBooking || !selectedVendorId) return;
    await api.shareBookingToVendor(token, shareBooking.id, selectedVendorId, feePerSeat);
    setShareBooking(null);
    setToast(`Booking ${shareBooking.id} shared with vendor!`);
    await loadAll();
  };

  const handleSaveRules = async () => {
    if (!token || !config) return;
    await api.updateRules(token, {
      booking_rules: bookingRulesText.split('\n').map((s) => s.trim()).filter(Boolean),
      parcel_rules: parcelRulesText.split('\n').map((s) => s.trim()).filter(Boolean),
      parcel_weights: config.parcel_weights,
    });
    setToast('Backend rules updated!');
    await loadAll();
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="p-3 rounded-2xl bg-blue-50 border border-blue-300 text-brand-blueDeep text-xs font-semibold flex justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')}>✕</button>
        </div>
      )}

      {activeTab === 'overview' && analytics && (
        <div className="space-y-6">
          <h1 className="text-2xl font-black text-brand-blueDeep">Admin Analytics</h1>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="futuristic-card rounded-2xl p-4">
              <div className="text-xs text-slate-600">People Transported</div>
              <div className="text-3xl font-black text-brand-blueDeep">{analytics.people_transported}</div>
            </div>
            <div className="futuristic-card rounded-2xl p-4 bg-emerald-50/70 border-emerald-200">
              <div className="text-xs text-lime-900">Parcels Transported</div>
              <div className="text-3xl font-black text-lime-900">{analytics.parcels_transported}</div>
            </div>
            <div className="futuristic-card rounded-2xl p-4">
              <div className="text-xs text-slate-600">Seats Shared w/ Vendors</div>
              <div className="text-3xl font-black text-brand-blue">{analytics.seats_shared_with_vendors}</div>
            </div>
            <div className="rounded-2xl p-4 bg-brand-blue text-white shadow-lg border-b-4 border-brand-green">
              <div className="text-xs text-sky-50">Total Earnings</div>
              <div className="text-3xl font-black text-brand-greenLight">{formatCurrency(analytics.total_earnings)}</div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'rides' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateRide} className="futuristic-card rounded-3xl p-6 space-y-4">
            <h1 className="text-2xl font-black text-brand-blueDeep">Post a New Ride</h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input type="date" required value={rideDate} onChange={(e) => setRideDate(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              <input type="time" required value={departureTime} onChange={(e) => setDepartureTime(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              <input type="text" required value={vehicleName} onChange={(e) => setVehicleName(e.target.value)} placeholder="Vehicle Name"
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              <input type="text" required value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source"
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              <input type="text" required value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Destination"
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={1} required value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} placeholder="Capacity"
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                <input type="number" min={50} required value={pricePerSeat} onChange={(e) => setPricePerSeat(Number(e.target.value))} placeholder="Seat ₹"
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-700 flex items-center gap-2">
                <input type="checkbox" checked={parcelEnabled} onChange={(e) => setParcelEnabled(e.target.checked)} />
                Accept Parcels
              </label>
              <button type="submit" className="px-5 py-2.5 rounded-xl btn-bio-electric text-xs font-bold uppercase">
                Publish Ride
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {rides.map((r) => (
              <div key={r.id} className="glass-panel-dark rounded-2xl p-4 space-y-2">
                <div className="flex justify-between">
                  <div>
                    <div className="text-xs text-brand-blue font-semibold">{r.ride_date} • {r.departure_time}</div>
                    <div className="font-bold text-brand-blueDeep">{r.source} → {r.destination}</div>
                    <div className="text-xs text-slate-600">{r.vehicle_name} • {r.capacity} Capacity • {formatCurrency(r.price_per_seat)}/seat</div>
                  </div>
                  <button type="button" onClick={() => token && api.deleteRide(token, r.id).then(loadAll)} className="text-xs text-rose-600 font-semibold">Delete</button>
                </div>
                <div className="text-xs text-slate-600">
                  Requested: <strong className="text-brand-blueDeep">{r.total_requested_seats}</strong> / {r.capacity}
                  {r.overflow_seats > 0 && <span className="ml-2 px-2 py-0.5 rounded-full bg-brand-greenLight text-lime-900 font-bold">+{r.overflow_seats} Overflow</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'requests' && (
        <div className="space-y-6">
          <h1 className="text-2xl font-black text-brand-blueDeep">Booking Requests &amp; Vendor Sharing</h1>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {seatBookings.map((b) => (
              <div key={b.id} className="glass-panel-dark rounded-2xl p-4 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[11px] font-mono text-slate-600">{b.id}</span>
                    <div className="font-bold text-brand-blueDeep">{b.passenger_name} • {b.seats} Seat(s)</div>
                    <div className="text-xs text-brand-blue font-semibold">{b.ride_source} → {b.ride_destination} ({b.ride_date})</div>
                    <div className="text-xs text-slate-600">{formatCurrency(b.total_amount)} • {b.payment_status}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-brand-blueDeep text-[10px] font-bold uppercase">{b.status}</span>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <a href={`tel:${b.passenger_phone}`} className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-brand-blue font-bold">Call {b.passenger_phone}</a>
                  <button type="button" onClick={() => token && api.adminDecideSeat(token, b.id, 'approved').then(loadAll)}
                    className="px-3 py-1.5 rounded-lg bg-brand-blue text-white font-bold">Approve</button>
                  <button type="button" onClick={() => setShareBooking(b)}
                    className="px-3 py-1.5 rounded-lg btn-cab-green font-black">Share to Vendor</button>
                  <button type="button" onClick={() => token && api.adminDecideSeat(token, b.id, 'rejected').then(loadAll)}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold">Reject</button>
                </div>
              </div>
            ))}
          </div>

          <h2 className="font-bold text-lg text-lime-900">Parcel Requests ({parcels.length})</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {parcels.map((p) => (
              <div key={p.id} className="glass-panel-dark rounded-2xl p-4 space-y-2">
                <div className="flex justify-between">
                  <div className="font-bold text-brand-blueDeep">{p.id} • {p.parcel_type} ({p.parcel_category})</div>
                  <span className="px-2.5 py-1 rounded-full bg-brand-greenLight text-lime-900 text-[10px] font-bold uppercase">{p.status}</span>
                </div>
                <div className="text-xs text-lime-900 font-semibold">{p.source} → {p.destination} • {p.weight_label}</div>
                <div className="flex gap-2 text-xs pt-1">
                  {p.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => token && api.updateParcelStatus(token, p.id, 'approved').then(loadAll)} className="px-3 py-1 rounded-lg bg-brand-blue text-white font-bold">Approve</button>
                      <button type="button" onClick={() => token && api.updateParcelStatus(token, p.id, 'rejected').then(loadAll)} className="px-3 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold">Reject</button>
                    </>
                  )}
                  {p.status === 'approved' && (
                    <button type="button" onClick={() => token && api.updateParcelStatus(token, p.id, 'in_transit').then(loadAll)} className="px-3 py-1 rounded-lg btn-cab-green font-black">Mark In-Transit</button>
                  )}
                  {p.status === 'in_transit' && (
                    <button type="button" onClick={() => token && api.updateParcelStatus(token, p.id, 'delivered').then(loadAll)} className="px-3 py-1 rounded-lg bg-brand-blue text-white font-bold">Mark Delivered</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'rules' && config && (
        <div className="space-y-4">
          <h1 className="text-2xl font-black text-brand-blueDeep">Live Backend Rules &amp; Rates</h1>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-panel-dark rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-brand-blue">Booking Rules (1 per line)</div>
              <textarea rows={7} value={bookingRulesText} onChange={(e) => setBookingRulesText(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-blue-200 text-xs text-slate-900" />
            </div>
            <div className="glass-panel-dark rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-lime-900">Parcel Rules (1 per line)</div>
              <textarea rows={7} value={parcelRulesText} onChange={(e) => setParcelRulesText(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-lime-300 text-xs text-slate-900" />
            </div>
          </div>
          <button type="button" onClick={handleSaveRules} className="px-6 py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
            Save &amp; Publish Backend Rules
          </button>
        </div>
      )}

      {shareBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4">
          <form onSubmit={handleShareVendor} className="futuristic-card rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-brand-blueDeep">Share {shareBooking.id} ({shareBooking.seats} Seats)</h3>
              <button type="button" onClick={() => setShareBooking(null)}>✕</button>
            </div>
            <div className="space-y-2">
              {vendors.map((v) => (
                <label key={v.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-blue-200 text-xs cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input type="radio" checked={selectedVendorId === v.id} onChange={() => setSelectedVendorId(v.id)} />
                    <span><strong>{v.name}</strong> ({v.vehicle_name})</span>
                  </span>
                  <a href={`tel:${v.phone}`} className="text-lime-900 font-bold">Call</a>
                </label>
              ))}
            </div>
            <div>
              <label className="block text-xs text-slate-700 mb-1">Admin Settlement per Seat (₹)</label>
              <input type="number" min={0} value={feePerSeat} onChange={(e) => setFeePerSeat(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
            </div>
            <button type="submit" className="w-full py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
              Confirm &amp; Pass Booking to Vendor
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
