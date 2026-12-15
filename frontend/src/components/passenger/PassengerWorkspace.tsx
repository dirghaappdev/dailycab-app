'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api, formatCurrency } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { BackendConfig, ParcelBooking, PassengerAnalytics, Ride, SeatBooking } from '@/types';
import type { PromoOfferBanner } from '@/components/shared/NotificationsPanel';

interface Props {
  activeTab: string;
  onTabChange: (tab: string) => void;
  promoOffer?: PromoOfferBanner | null;
  onDismissPromoOffer?: () => void;
}

export default function PassengerWorkspace({ activeTab, onTabChange, promoOffer, onDismissPromoOffer }: Props) {
  const { user, token } = useAuth();

  const [rides, setRides] = useState<Ride[]>([]);
  const [config, setConfig] = useState<BackendConfig | null>(null);
  const [bookings, setBookings] = useState<SeatBooking[]>([]);
  const [parcels, setParcels] = useState<ParcelBooking[]>([]);
  const [analytics, setAnalytics] = useState<PassengerAnalytics | null>(null);

  const [searchDate, setSearchDate] = useState('');
  const [searchSource, setSearchSource] = useState('');
  const [searchDest, setSearchDest] = useState('');
  const [toast, setToast] = useState('');

  // Seat Modal State
  const [seatRide, setSeatRide] = useState<Ride | null>(null);
  const [seatStep, setSeatStep] = useState<1 | 2 | 3>(1);
  const [seats, setSeats] = useState(1);
  const [preferredTime, setPreferredTime] = useState('06:30');
  const [pickupPoint, setPickupPoint] = useState('');
  const [dropPoint, setDropPoint] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI (Google Pay / PhonePe)');
  const [createdBookingId, setCreatedBookingId] = useState('');

  // Parcel Modal State
  const [parcelRide, setParcelRide] = useState<Ride | null>(null);
  const [parcelStep, setParcelStep] = useState<1 | 2>(1);
  const [parcelType, setParcelType] = useState('');
  const [parcelCategory, setParcelCategory] = useState('Standard');
  const [weightId, setWeightId] = useState('w_under_1');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');

  const loadData = useCallback(async () => {
    if (!token) return;
    const [ridesRes, cfgRes, bkRes, pclRes, anaRes] = await Promise.all([
      api.searchRides({
        travel_date: searchDate || undefined,
        source: searchSource || undefined,
        destination: searchDest || undefined,
        parcel_only: activeTab === 'parcel',
      }),
      api.getRules(),
      api.listSeatBookings(token),
      api.listParcels(token),
      api.getPassengerAnalytics(token),
    ]);
    setRides(ridesRes);
    setConfig(cfgRes);
    setBookings(bkRes);
    setParcels(pclRes);
    setAnalytics(anaRes);
    if (!parcelType && cfgRes.parcel_types.length > 0) {
      setParcelType(cfgRes.parcel_types[0]);
    }
  }, [token, searchDate, searchSource, searchDest, activeTab, parcelType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getPointsForCity = (city: string, preferred?: string) => {
    const map = config?.route_points || {};
    const t = city.trim();
    let list: string[] = [];
    if (t) {
      if (Array.isArray(map[t])) list = [...map[t]];
      else {
        const lower = t.toLowerCase();
        const key = Object.keys(map).find(
          (k) => k.toLowerCase() === lower || k.toLowerCase().includes(lower) || lower.includes(k.toLowerCase())
        );
        if (key && Array.isArray(map[key])) list = [...map[key]];
      }
      if (list.length === 0) list = [`${t} Main Bus Stand`, `${t} Highway Bypass`, `${t} City Center`];
    }
    if (preferred && !list.includes(preferred)) list.unshift(preferred);
    return list;
  };

  const getBookingPointsForRide = (ride: Ride, mode: 'pickup' | 'drop', preferred?: string) => {
    const explicit = mode === 'pickup' ? ride.pickup_spots : ride.drop_spots;
    if (Array.isArray(explicit) && explicit.length > 0) {
      const list = explicit.map((s) => s.trim()).filter(Boolean);
      if (preferred && !list.includes(preferred)) list.unshift(preferred);
      return list;
    }
    const primary = mode === 'pickup' ? ride.source : ride.destination;
    const pts = [...getPointsForCity(primary)];
    (ride.via_points || []).forEach((vCity) => {
      getPointsForCity(vCity).forEach((pt) => {
        const label = pt.toLowerCase().includes(vCity.toLowerCase()) ? `${pt} (Via)` : `${vCity} — ${pt} (Via)`;
        if (!pts.includes(label)) pts.push(label);
      });
    });
    if (preferred && !pts.includes(preferred)) pts.unshift(preferred);
    return pts;
  };

  const openSeatModal = (ride: Ride) => {
    setSeatRide(ride);
    setSeatStep(1);
    setSeats(1);
    setPreferredTime(ride.departure_time);
    setPickupPoint((ride.pickup_spots && ride.pickup_spots[0]) || ride.pickup_point || getPointsForCity(ride.source)[0] || ride.source);
    setDropPoint((ride.drop_spots && ride.drop_spots[0]) || ride.drop_point || getPointsForCity(ride.destination)[0] || ride.destination);
    setCreatedBookingId('');
  };

  const openParcelModal = (ride: Ride) => {
    setParcelRide(ride);
    setParcelStep(1);
    setReceiverName('');
    setReceiverPhone('');
  };

  const computeParcelRange = () => {
    if (!config) return { min: 120, max: 180, label: 'Under 1 kg' };
    const w = config.parcel_weights.find((x) => x.id === weightId) || config.parcel_weights[0];
    const c = config.parcel_categories.find((x) => x.id === parcelCategory) || config.parcel_categories[0];
    return {
      min: Math.round(w.minPrice * c.multiplier),
      max: Math.round(w.maxPrice * c.multiplier),
      label: w.label,
    };
  };

  const handleConfirmSeatGateway = async () => {
    if (!token || !seatRide) return;
    const isPayLater = paymentMethod.includes('After');
    const created = await api.createSeatBooking(token, {
      ride_id: seatRide.id,
      seats,
      pickup_point: pickupPoint,
      drop_point: dropPoint,
      preferred_time: preferredTime,
      passenger_phone: user?.phone,
      payment_method: paymentMethod,
      payment_status: isPayLater ? 'Pay Later' : 'Paid',
    });
    setCreatedBookingId(created.id);
    setSeatRide(null);
    setToast(`Booking ${created.id} submitted! Admin will contact & confirm shortly.`);
    onTabChange('bookings');
    await loadData();
  };

  const handleConfirmParcel = async () => {
    if (!token || !parcelRide) return;
    const created = await api.createParcel(token, {
      ride_id: parcelRide.id,
      parcel_type: parcelType,
      parcel_category: parcelCategory,
      weight_id: weightId,
      receiver_name: receiverName,
      receiver_phone: receiverPhone,
    });
    setParcelRide(null);
    setToast(`Parcel request ${created.id} raised for Admin approval!`);
    onTabChange('bookings');
    await loadData();
  };

  const isParcelMode = activeTab === 'parcel';

  return (
    <div className="space-y-6">
      {toast && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-300 text-brand-blueDeep text-xs font-semibold flex justify-between items-center">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="text-brand-blue font-bold">✕</button>
        </div>
      )}

      {(activeTab === 'search' || activeTab === 'parcel') && (
        <>
          {promoOffer && (
            <div className="rounded-2xl p-4 bg-gradient-to-r from-emerald-50 to-blue-50 border-2 border-emerald-300 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-emerald-900 uppercase">Offer For You</span>
                  {promoOffer.promoCode && (
                    <span className="px-2 py-0.5 rounded-full bg-brand-blue text-white text-[10px] font-mono font-bold">
                      {promoOffer.promoCode}
                    </span>
                  )}
                </div>
                <div className="font-bold text-sm text-brand-blueDeep mt-0.5">{promoOffer.title}</div>
                <p className="text-xs text-slate-700 mt-0.5">{promoOffer.body}</p>
              </div>
              {onDismissPromoOffer && (
                <button type="button" onClick={onDismissPromoOffer} className="text-slate-500 hover:text-brand-blue font-bold">✕</button>
              )}
            </div>
          )}
          <div className="futuristic-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-black text-brand-blueDeep">
                  {isParcelMode ? 'Send a Parcel on Upcoming Rides' : 'Search & Book Your Ride'}
                </h1>
                <p className="text-xs text-slate-600">
                  {isParcelMode
                    ? 'Enter source & destination, pick a ride, review probable price range & parcel rules.'
                    : 'Search by travel date OR source & destination to view upcoming rides.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTabChange(isParcelMode ? 'search' : 'parcel')}
                className="self-start px-4 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-brand-blue"
              >
                Switch to {isParcelMode ? 'Seat Booking' : 'Parcel Booking'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input type="text" value={searchSource} onChange={(e) => setSearchSource(e.target.value)} placeholder="Source (e.g. Shrirampur)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              <input type="text" value={searchDest} onChange={(e) => setSearchDest(e.target.value)} placeholder="Destination (e.g. Pune)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              <input type="date" value={searchDate} onChange={(e) => setSearchDate(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              <button
                type="button"
                onClick={() => { setSearchDate(''); setSearchSource(''); setSearchDest(''); }}
                className="px-4 py-2.5 rounded-xl bg-brand-greenLight hover:bg-emerald-200 border border-lime-300 text-xs font-bold text-lime-900"
              >
                Show All Upcoming
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {rides.map((ride) => (
              <div key={ride.id} className="glass-panel-dark rounded-3xl p-5 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="text-xs font-bold text-brand-blue">{ride.ride_date} • {ride.departure_time}</div>
                    <div className="text-lg font-bold text-brand-blueDeep">{ride.source} → {ride.destination}</div>
                    {ride.via_points && ride.via_points.length > 0 && (
                      <div className="text-xs font-semibold text-brand-blue">Via: {ride.via_points.join(' → ')}</div>
                    )}
                    <div className="text-xs text-slate-600">{ride.vehicle_name} • {ride.remaining_primary_seats > 0 ? `${ride.remaining_primary_seats} of ${ride.capacity} primary seats open` : 'High Demand (Partner Cab Backup)'}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-600">{isParcelMode ? 'Parcel from' : 'Per Seat'}</div>
                    <div className="text-xl font-black text-brand-blue">
                      {isParcelMode ? '₹120+' : formatCurrency(ride.price_per_seat)}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 pt-2 border-t border-blue-200">
                  {isParcelMode ? (
                    <button type="button" onClick={() => openParcelModal(ride)} className="flex-1 py-2.5 rounded-xl btn-cab-green text-xs font-black uppercase">
                      Book Parcel on This Ride
                    </button>
                  ) : (
                    <>
                      <button type="button" onClick={() => openSeatModal(ride)} className="flex-1 py-2.5 rounded-xl btn-bio-electric text-xs font-bold uppercase">
                        Select Seats &amp; Book
                      </button>
                      {ride.parcel_enabled && (
                        <button type="button" onClick={() => openParcelModal(ride)} className="px-4 py-2.5 rounded-xl bg-brand-greenLight border border-lime-300 text-xs font-bold text-lime-900">
                          Parcel
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {activeTab === 'bookings' && (
        <div className="space-y-6">
          <h1 className="text-2xl font-black text-brand-blueDeep">My Trips &amp; Parcels</h1>

          <div className="space-y-3">
            <h2 className="font-bold text-base text-brand-blue">Seat Bookings ({bookings.length})</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {bookings.map((b) => (
                <div key={b.id} className="glass-panel-dark rounded-2xl p-4 space-y-2">
                  <div className="flex justify-between">
                    <div>
                      <span className="text-[11px] font-mono text-slate-600">{b.id}</span>
                      <div className="font-bold text-brand-blueDeep">{b.ride_source} → {b.ride_destination}</div>
                      <div className="text-xs text-brand-blue font-semibold">{b.ride_date} • {b.preferred_time}</div>
                    </div>
                    <span className="px-2.5 py-1 h-fit rounded-full bg-brand-greenLight border border-lime-300 text-lime-900 text-[10px] font-bold uppercase">{b.status.replace('_', ' ')}</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {b.seats} seat(s) • Total: <strong className="text-brand-blue">{formatCurrency(b.total_amount)}</strong> • {b.payment_status}
                  </div>
                  {b.vendor_name && (
                    <div className="p-2 rounded-xl bg-blue-50 border border-blue-200 text-xs text-brand-blueDeep">
                      Partner Cab: <strong>{b.vendor_name}</strong> ({b.vendor_vehicle}) • {b.vendor_phone}
                    </div>
                  )}
                  {b.admin_note && (
                    <div className={b.status === 'rejected' ? 'p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium' : 'text-[11px] text-slate-600 italic'}>
                      {b.admin_note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-bold text-base text-lime-900">Parcel Bookings ({parcels.length})</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {parcels.map((p) => (
                <div key={p.id} className="glass-panel-dark rounded-2xl p-4 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-bold text-brand-blueDeep">{p.parcel_type} ({p.parcel_category})</span>
                    <span className="px-2.5 py-1 rounded-full bg-brand-greenLight border border-lime-300 text-lime-900 text-[10px] font-bold uppercase">{p.status.replace('_', ' ')}</span>
                  </div>
                  <div className="text-xs text-lime-900 font-semibold">{p.source} → {p.destination} • {p.weight_label}</div>
                  <div className="text-xs text-slate-600">Probable Rate: {formatCurrency(p.probable_min)} – {formatCurrency(p.probable_max)}</div>
                  {p.admin_note && (
                    <div className={p.status === 'rejected' ? 'p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium' : 'text-[11px] text-slate-600 italic'}>
                      {p.admin_note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && analytics && (
        <div className="space-y-6">
          <div className="rounded-3xl p-6 bg-brand-blue text-white shadow-xl border-b-4 border-brand-green">
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              You Saved <span className="text-brand-greenLight">{formatCurrency(analytics.money_saved)}</span> with DailyCab!
            </h1>
            <p className="text-xs text-sky-50 mt-1">
              Compared to regular buses + auto transfers or private cabs ({formatCurrency(analytics.baseline_cost)} baseline vs {formatCurrency(analytics.total_spent)} spent).
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-panel-dark rounded-2xl p-4">
              <div className="text-xs text-slate-600">Times Traveled</div>
              <div className="text-2xl font-black text-brand-blueDeep">{analytics.times_traveled} ({analytics.seats_booked} seats)</div>
            </div>
            <div className="glass-panel-dark rounded-2xl p-4">
              <div className="text-xs text-slate-600">Total Saved</div>
              <div className="text-2xl font-black text-brand-blue">{formatCurrency(analytics.money_saved)}</div>
            </div>
            <div className="glass-panel-dark rounded-2xl p-4 bg-emerald-50/70 border-emerald-200">
              <div className="text-xs text-lime-900">Parcels Sent</div>
              <div className="text-2xl font-black text-lime-900">{analytics.parcels_sent}</div>
            </div>
            <div className="glass-panel-dark rounded-2xl p-4">
              <div className="text-xs text-slate-600">Distance / CO₂ Saved</div>
              <div className="text-2xl font-black text-brand-blueDeep">{analytics.approx_km_traveled} km / {analytics.co2_saved_kg}kg</div>
            </div>
          </div>
        </div>
      )}

      {seatRide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4">
          <div className="futuristic-card rounded-3xl p-6 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold text-brand-blueDeep">{seatRide.source} → {seatRide.destination}</h3>
                <p className="text-xs text-slate-600">{seatRide.ride_date} • {seatRide.vehicle_name}</p>
              </div>
              <button type="button" onClick={() => setSeatRide(null)} className="text-slate-600 hover:text-brand-blue">✕</button>
            </div>

            {seatStep === 1 && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-700 mb-1">Seats</label>
                    <select value={seats} onChange={(e) => setSeats(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                      {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} Seat(s)</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-700 mb-1">Time</label>
                    <input type="time" value={preferredTime} onChange={(e) => setPreferredTime(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-700 mb-1">
                    Pickup Point ({seatRide.source}{seatRide.via_points && seatRide.via_points.length > 0 ? ' / Via' : ''})
                  </label>
                  <select value={pickupPoint} onChange={(e) => setPickupPoint(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                    {getBookingPointsForRide(seatRide, 'pickup', pickupPoint).map((pt) => (
                      <option key={pt} value={pt}>{pt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-700 mb-1">
                    Drop Point ({seatRide.destination}{seatRide.via_points && seatRide.via_points.length > 0 ? ' / Via' : ''})
                  </label>
                  <select value={dropPoint} onChange={(e) => setDropPoint(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                    {getBookingPointsForRide(seatRide, 'drop', dropPoint).map((pt) => (
                      <option key={pt} value={pt}>{pt}</option>
                    ))}
                  </select>
                </div>
                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 flex justify-between items-center">
                  <span className="text-xs text-brand-blueDeep font-semibold">Total Amount</span>
                  <span className="text-xl font-black text-brand-blue">{formatCurrency(seats * seatRide.price_per_seat)}</span>
                </div>
                <button type="button" onClick={() => setSeatStep(2)} className="w-full py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
                  Continue to Confirmation &amp; Rules
                </button>
              </div>
            )}

            {seatStep === 2 && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-xs space-y-1.5">
                  <div className="flex justify-between"><span>Seats Booked</span><strong>{seats}</strong></div>
                  <div className="flex justify-between"><span>Total to Pay</span><strong className="text-brand-blue">{formatCurrency(seats * seatRide.price_per_seat)}</strong></div>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50 border border-lime-300 space-y-2">
                  <div className="text-xs font-bold uppercase text-lime-900">Booking Rules (From Backend)</div>
                  <ul className="list-disc pl-4 text-xs text-slate-700 space-y-1">
                    {config?.booking_rules.map((r, i) => {
                      const isReq = /^\[required\]\s*/i.test(r);
                      const txt = isReq ? r.replace(/^\[required\]\s*/i, '') : r;
                      return <li key={i}>{isReq && <span className="inline-block mr-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-black uppercase">Required</span>}{txt}</li>;
                    })}
                  </ul>
                </div>
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
                  <button type="button" onClick={() => setSeatStep(1)} className="w-full sm:w-auto px-5 py-3 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-brand-blue text-xs font-bold text-center">Back</button>
                  <button type="button" onClick={() => setSeatStep(3)} className="w-full sm:flex-1 px-4 py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 whitespace-nowrap">
                    Confirm Booking &amp; Pay
                  </button>
                </div>
              </div>
            )}

            {seatStep === 3 && (
              <div className="space-y-3">
                <div className="text-xs text-brand-blue font-semibold">
                  Select Payment Gateway Mode ({formatCurrency(seats * seatRide.price_per_seat)}) {createdBookingId && `• ${createdBookingId}`}
                </div>
                {['UPI (Google Pay / PhonePe)', 'Debit / Credit Card', 'Pay After Admin Approval'].map((m) => (
                  <label key={m} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-blue-200 text-xs cursor-pointer">
                    <input type="radio" checked={paymentMethod === m} onChange={() => setPaymentMethod(m)} />
                    <span>{m}</span>
                  </label>
                ))}
                <button type="button" onClick={handleConfirmSeatGateway} className="w-full py-3 rounded-xl btn-cab-green text-xs font-black uppercase">
                  Authorize &amp; Finish Booking
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {parcelRide && config && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4">
          <div className="futuristic-card rounded-3xl p-6 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold text-brand-blueDeep">Parcel: {parcelRide.source} → {parcelRide.destination}</h3>
                <p className="text-xs text-slate-600">{parcelRide.ride_date} • {parcelRide.departure_time}</p>
              </div>
              <button type="button" onClick={() => setParcelRide(null)} className="text-slate-600 hover:text-brand-blue">✕</button>
            </div>

            {parcelStep === 1 ? (
              <div className="space-y-3">
                <select value={parcelType} onChange={(e) => setParcelType(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                  {config.parcel_types.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <select value={parcelCategory} onChange={(e) => setParcelCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                    {config.parcel_categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                  <select value={weightId} onChange={(e) => setWeightId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                    {config.parcel_weights.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" required value={receiverName} onChange={(e) => setReceiverName(e.target.value)} placeholder="Receiver Name"
                    className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                  <input type="tel" required value={receiverPhone} onChange={(e) => setReceiverPhone(e.target.value)} placeholder="Receiver Mobile"
                    className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50 border border-lime-300 flex justify-between items-center">
                  <span className="text-xs text-lime-900 font-bold">Probable Price Range</span>
                  <span className="text-xl font-black text-brand-blueDeep">
                    {formatCurrency(computeParcelRange().min)} – {formatCurrency(computeParcelRange().max)}
                  </span>
                </div>
                <button type="button" onClick={() => setParcelStep(2)} className="w-full py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
                  Review Parcel &amp; Rules
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-xs space-y-1.5">
                  <div className="flex justify-between"><span>Type / Category</span><strong>{parcelType} ({parcelCategory})</strong></div>
                  <div className="flex justify-between"><span>Weight</span><strong>{computeParcelRange().label}</strong></div>
                  <div className="flex justify-between"><span>Probable Rate</span><strong className="text-lime-900">{formatCurrency(computeParcelRange().min)} – {formatCurrency(computeParcelRange().max)}</strong></div>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50 border border-lime-300 space-y-2">
                  <div className="text-xs font-bold uppercase text-lime-900">Parcel Rules (From Backend)</div>
                  <ul className="list-disc pl-4 text-xs text-slate-700 space-y-1">
                    {config.parcel_rules.map((r, i) => {
                      const isReq = /^\[required\]\s*/i.test(r);
                      const txt = isReq ? r.replace(/^\[required\]\s*/i, '') : r;
                      return <li key={i}>{isReq && <span className="inline-block mr-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-black uppercase">Required</span>}{txt}</li>;
                    })}
                  </ul>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setParcelStep(1)} className="px-4 py-3 rounded-xl bg-blue-50 text-brand-blue text-xs font-bold">Back</button>
                  <button type="button" onClick={handleConfirmParcel} className="flex-1 py-3 rounded-xl btn-cab-green text-xs font-black uppercase">
                    Confirm Parcel Request
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
