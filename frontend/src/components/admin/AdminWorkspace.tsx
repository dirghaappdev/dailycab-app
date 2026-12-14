'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api, formatCurrency } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import PinOtpInput from '@/components/PinOtpInput';
import CitySelect from '@/components/CitySelect';
import { REJECTION_REASONS, formatRejectionNote } from '@/lib/rejectionReasons';
import type { AdminAnalytics, BackendConfig, ParcelBooking, Ride, SeatBooking, User } from '@/types';

interface Props {
  activeTab: string;
}

export default function AdminWorkspace({ activeTab }: Props) {
  const { user, token } = useAuth();
  const isSuperAdmin = user?.role === 'superadmin';
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [rides, setRides] = useState<Ride[]>([]);
  const [seatBookings, setSeatBookings] = useState<SeatBooking[]>([]);
  const [parcels, setParcels] = useState<ParcelBooking[]>([]);
  const [vendors, setVendors] = useState<User[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [config, setConfig] = useState<BackendConfig | null>(null);
  const [toast, setToast] = useState('');

  // Manual User Creation State
  const [newRole, setNewRole] = useState<'passenger' | 'vendor' | 'helper' | 'admin'>('vendor');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCity, setNewCity] = useState('Shrirampur');
  const [newPassword, setNewPassword] = useState('');
  const [newVehicleName, setNewVehicleName] = useState('');
  const [newVehicleNumber, setNewVehicleNumber] = useState('');
  const [newHub, setNewHub] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [usersSubTab, setUsersSubTab] = useState<'assign' | 'create'>('assign');
  const [userPhoneSearch, setUserPhoneSearch] = useState('');

  // Role Assignment Modal State
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [assignRole, setAssignRole] = useState<'passenger' | 'vendor' | 'helper' | 'admin'>('passenger');
  const [assignVehicleName, setAssignVehicleName] = useState('');
  const [assignVehicleNumber, setAssignVehicleNumber] = useState('');
  const [assignHub, setAssignHub] = useState('');

  // PIN Reset / Unlock Modal State
  const [resetPinUser, setResetPinUser] = useState<User | null>(null);
  const [resetPinValue, setResetPinValue] = useState('123456');

  // Post Ride Form
  const [rideDate, setRideDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [departureTime, setDepartureTime] = useState('07:00');
  const [source, setSource] = useState('Shrirampur');
  const [destination, setDestination] = useState('Pune (Shivajinagar)');
  const [pickupPoint, setPickupPoint] = useState('Shrirampur Bus Stand');
  const [dropPoint, setDropPoint] = useState('Shivajinagar Bus Stand');
  const [viaPoints, setViaPoints] = useState<string[]>([]);
  const [customViaText, setCustomViaText] = useState('');
  const [pickupSpots, setPickupSpots] = useState<string[]>([]);
  const [dropSpots, setDropSpots] = useState<string[]>([]);
  const [customPickupSpot, setCustomPickupSpot] = useState('');
  const [customDropSpot, setCustomDropSpot] = useState('');
  const [customSpotPool, setCustomSpotPool] = useState<{ pickup: string[]; drop: string[] }>({ pickup: [], drop: [] });
  const [vehicleName, setVehicleName] = useState('Maruti Ertiga AC');
  const [capacity, setCapacity] = useState(6);
  const [pricePerSeat, setPricePerSeat] = useState(550);
  const [parcelEnabled, setParcelEnabled] = useState(true);

  // Share-to-vendor modal
  const [shareBooking, setShareBooking] = useState<SeatBooking | null>(null);
  const [selectedVendorId, setSelectedVendorId] = useState('');
  const [feePerSeat, setFeePerSeat] = useState(120);

  // Rejection Reason modal
  const [rejectTarget, setRejectTarget] = useState<{ kind: 'seat' | 'parcel'; id: string; summary: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectNote, setRejectNote] = useState('');
  const [rejectError, setRejectError] = useState('');

  // Rules & App Version Config editor
  const [bookingRulesText, setBookingRulesText] = useState('');
  const [parcelRulesText, setParcelRulesText] = useState('');
  const [rejectionReasonsText, setRejectionReasonsText] = useState('');
  const [latestVersionName, setLatestVersionName] = useState('2.0.0');
  const [minSupportedVersionName, setMinSupportedVersionName] = useState('2.0.0');
  const [updatePolicy, setUpdatePolicy] = useState<'auto' | 'soft' | 'force' | 'none'>('auto');
  const [updateMessage, setUpdateMessage] = useState('A new version of DailyCab is available with faster booking and live updates.');
  const [updateUrl, setUpdateUrl] = useState('https://dailycab.co.in/app.html');

  const loadAll = useCallback(async () => {
    if (!token) return;
    const [ana, rds, bks, pcls, vends, usrs, cfg] = await Promise.all([
      api.getAdminAnalytics(token),
      api.searchRides({ include_past: true }),
      api.listSeatBookings(token),
      api.listParcels(token),
      api.listVendors(token),
      isSuperAdmin ? api.listUsers(token) : Promise.resolve([]),
      api.getRules(),
    ]);
    setAnalytics(ana);
    setRides(rds);
    setSeatBookings(bks);
    setParcels(pcls);
    setVendors(vends);
    setAllUsers(usrs);
    setConfig(cfg);
    setBookingRulesText(cfg.booking_rules.join('\n'));
    setParcelRulesText(cfg.parcel_rules.join('\n'));
    setRejectionReasonsText((cfg.rejection_reasons && cfg.rejection_reasons.length ? cfg.rejection_reasons : [...REJECTION_REASONS]).join('\n'));
    setLatestVersionName(cfg.latest_version_name || cfg.app_version || '2.0.0');
    setMinSupportedVersionName(cfg.min_supported_version_name || cfg.latest_version_name || cfg.app_version || '2.0.0');
    setUpdatePolicy(cfg.update_policy || 'auto');
    setUpdateMessage(cfg.update_message || 'A new version of DailyCab is available with faster booking and live updates.');
    setUpdateUrl(cfg.update_url || 'https://dailycab.co.in/app.html');
    if (vends.length > 0 && !selectedVendorId) {
      setSelectedVendorId(vends[0].id);
    }
  }, [token, selectedVendorId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const getPointsForCity = useCallback(
    (city: string) => {
      const map = config?.route_points || {};
      const t = city.trim();
      if (!t) return [];
      if (Array.isArray(map[t]) && map[t].length > 0) return map[t];
      const lower = t.toLowerCase();
      const key = Object.keys(map).find(
        (k) => k.toLowerCase() === lower || k.toLowerCase().includes(lower) || lower.includes(k.toLowerCase())
      );
      if (key && Array.isArray(map[key]) && map[key].length > 0) return map[key];
      return [`${t} Main Bus Stand`, `${t} Highway Bypass`, `${t} City Center`];
    },
    [config]
  );

  useEffect(() => {
    const pts = getPointsForCity(source);
    if (pts.length > 0 && !pts.includes(pickupPoint)) setPickupPoint(pts[0]);
    setPickupSpots((prev) => {
      const next = [...prev];
      pts.forEach((p) => {
        if (p && !next.includes(p)) next.push(p);
      });
      return next;
    });
  }, [source, getPointsForCity, pickupPoint]);

  useEffect(() => {
    const pts = getPointsForCity(destination);
    if (pts.length > 0 && !pts.includes(dropPoint)) setDropPoint(pts[0]);
    setDropSpots((prev) => {
      const next = [...prev];
      pts.forEach((p) => {
        if (p && !next.includes(p)) next.push(p);
      });
      return next;
    });
  }, [destination, getPointsForCity, dropPoint]);

  const formatViaSpotLabel = (city: string, spot: string) =>
    spot.toLowerCase().includes(city.toLowerCase()) ? spot : `${city} — ${spot}`;

  const mergedViaCities = React.useMemo(() => {
    const customList = customViaText.split(',').map((s) => s.trim()).filter(Boolean);
    const merged = [...viaPoints];
    customList.forEach((c) => {
      if (!merged.some((x) => x.toLowerCase() === c.toLowerCase())) merged.push(c);
    });
    return merged;
  }, [viaPoints, customViaText]);

  const candidatePickupSpots = React.useMemo(() => {
    const out: string[] = [];
    const add = (s: string) => {
      if (s && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
    };
    getPointsForCity(source).forEach(add);
    mergedViaCities.forEach((vc) => getPointsForCity(vc).forEach((sp) => add(formatViaSpotLabel(vc, sp))));
    customSpotPool.pickup.forEach(add);
    return out;
  }, [source, mergedViaCities, customSpotPool.pickup, getPointsForCity]);

  const candidateDropSpots = React.useMemo(() => {
    const out: string[] = [];
    const add = (s: string) => {
      if (s && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
    };
    getPointsForCity(destination).forEach(add);
    mergedViaCities.forEach((vc) => getPointsForCity(vc).forEach((sp) => add(formatViaSpotLabel(vc, sp))));
    customSpotPool.drop.forEach(add);
    return out;
  }, [destination, mergedViaCities, customSpotPool.drop, getPointsForCity]);

  const toggleViaCity = (city: string) => {
    const exists = viaPoints.includes(city);
    if (exists) {
      setViaPoints((prev) => prev.filter((x) => x !== city));
      const prefix = `${city.toLowerCase()} —`;
      setPickupSpots((prev) => prev.filter((s) => !s.toLowerCase().startsWith(prefix)));
      setDropSpots((prev) => prev.filter((s) => !s.toLowerCase().startsWith(prefix)));
    } else {
      setViaPoints((prev) => [...prev, city]);
      const extra = getPointsForCity(city).map((sp) => formatViaSpotLabel(city, sp));
      setPickupSpots((prev) => Array.from(new Set([...prev, ...extra])));
      setDropSpots((prev) => Array.from(new Set([...prev, ...extra])));
    }
  };

  const handleCreateRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const finalPickupSpots = Array.from(new Set([pickupPoint, ...pickupSpots].filter(Boolean)));
    const finalDropSpots = Array.from(new Set([dropPoint, ...dropSpots].filter(Boolean)));
    await api.createRide(token, {
      ride_date: rideDate,
      departure_time: departureTime,
      source,
      destination,
      pickup_point: pickupPoint || finalPickupSpots[0] || '',
      drop_point: dropPoint || finalDropSpots[0] || '',
      via_points: mergedViaCities,
      pickup_spots: finalPickupSpots,
      drop_spots: finalDropSpots,
      vehicle_name: vehicleName,
      capacity,
      price_per_seat: pricePerSeat,
      parcel_enabled: parcelEnabled,
      notes: '',
    });
    setViaPoints([]);
    setCustomViaText('');
    setCustomSpotPool({ pickup: [], drop: [] });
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
    const reasons = rejectionReasonsText.split('\n').map((s) => s.trim()).filter(Boolean);
    const payload: Record<string, unknown> = {
      booking_rules: bookingRulesText.split('\n').map((s) => s.trim()).filter(Boolean),
      parcel_rules: parcelRulesText.split('\n').map((s) => s.trim()).filter(Boolean),
      parcel_weights: config.parcel_weights,
      rejection_reasons: reasons.length ? reasons : [...REJECTION_REASONS],
    };
    if (isSuperAdmin) {
      payload.latest_version_name = latestVersionName.trim();
      payload.min_supported_version_name = minSupportedVersionName.trim();
      payload.update_policy = updatePolicy;
      payload.update_message = updateMessage.trim();
      payload.update_url = updateUrl.trim();
    }
    await api.updateRules(token, payload);
    setToast('Backend rules updated!');
    await loadAll();
  };

  const openRejectModal = (kind: 'seat' | 'parcel', id: string, summary: string) => {
    setRejectTarget({ kind, id, summary });
    setRejectReason('');
    setRejectNote('');
    setRejectError('');
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError('Please select a reason for rejection.');
      return;
    }
    if (rejectReason.trim() === 'Other' && !rejectNote.trim()) {
      setRejectError('Please enter a custom reason when "Other" is selected.');
      return;
    }
    const note = formatRejectionNote(rejectReason, rejectNote);
    if (rejectTarget.kind === 'seat') {
      await api.adminDecideSeat(token, rejectTarget.id, 'rejected', note);
    } else {
      await api.updateParcelStatus(token, rejectTarget.id, 'rejected', undefined, note);
    }
    setRejectTarget(null);
    setToast(`${rejectTarget.kind === 'seat' ? 'Booking' : 'Parcel'} ${rejectTarget.id} rejected.`);
    await loadAll();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!/^\d{10}$/.test(newPhone)) {
      setToast('Mobile number must be exactly 10 digits.');
      return;
    }
    await api.createUser(token, {
      role: newRole,
      name: newName,
      phone: newPhone,
      email: newEmail,
      city: newCity,
      pin: newPassword,
      vehicle_name: newRole === 'vendor' ? newVehicleName : undefined,
      vehicle_number: newRole === 'vendor' ? newVehicleNumber : undefined,
      assigned_hub: newRole === 'helper' ? newHub : undefined,
    });
    setNewName('');
    setNewPhone('');
    setNewEmail('');
    setNewPassword('');
    setNewVehicleName('');
    setNewVehicleNumber('');
    setNewHub('');
    setToast(`Created user (${newRole}) manually.`);
    await loadAll();
  };

  const openRoleModal = (u: User) => {
    setEditingUser(u);
    setAssignRole((u.role === 'superadmin' ? 'admin' : u.role) as 'passenger' | 'vendor' | 'helper' | 'admin');
    setAssignVehicleName(u.vehicle_name || '');
    setAssignVehicleNumber(u.vehicle_number || '');
    setAssignHub(u.assigned_hub || '');
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingUser) return;
    await api.assignUserRole(token, editingUser.id, {
      role: assignRole,
      vehicle_name: assignRole === 'vendor' ? assignVehicleName : undefined,
      vehicle_number: assignRole === 'vendor' ? assignVehicleNumber : undefined,
      assigned_hub: assignRole === 'helper' ? assignHub : undefined,
    });
    setToast(`Updated ${editingUser.name} to ${assignRole.toUpperCase()}.`);
    setEditingUser(null);
    await loadAll();
  };

  const openResetPinModal = (u: User) => {
    setResetPinUser(u);
    setResetPinValue('123456');
  };

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !resetPinUser) return;
    if (!/^\d{6}$/.test(resetPinValue)) {
      setToast('PIN must be exactly 6 numeric digits.');
      return;
    }
    await api.resetUserPin(token, resetPinUser.id, resetPinValue);
    setToast(`PIN updated and account unlocked for ${resetPinUser.name}.`);
    setResetPinUser(null);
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
              <select required value={pickupPoint} onChange={(e) => setPickupPoint(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                {getPointsForCity(source).map((pt) => (
                  <option key={pt} value={pt}>{pt}</option>
                ))}
              </select>
              <input type="text" required value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Destination"
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              <select required value={dropPoint} onChange={(e) => setDropPoint(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                {getPointsForCity(destination).map((pt) => (
                  <option key={pt} value={pt}>{pt}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={1} required value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} placeholder="Capacity"
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                <input type="number" min={50} required value={pricePerSeat} onChange={(e) => setPricePerSeat(Number(e.target.value))} placeholder="Seat ₹"
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-brand-blueDeep">Cities Coming on Our Way (Via Cities)</span>
                <span className="text-[11px] font-bold text-brand-blue">
                  {[source, ...mergedViaCities, destination].filter(Boolean).join(' → ')}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.keys(config?.route_points || {}).map((city) => {
                  const active = viaPoints.includes(city);
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => toggleViaCity(city)}
                      className={active
                        ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-blue text-white border border-brand-blue'
                        : 'px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white text-slate-700 border border-blue-200'}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <CitySelect
                  required={false}
                  value=""
                  onChange={(city) => {
                    if (city && !viaPoints.includes(city)) toggleViaCity(city);
                  }}
                  placeholder="+ Add Maharashtra city on the way..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={customViaText}
                  onChange={(e) => setCustomViaText(e.target.value)}
                  placeholder="Or custom stops (comma-separated, e.g. Loni, Shirur)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900"
                />
              </div>
              {viaPoints.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {viaPoints.map((c, idx) => (
                    <span key={c} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-greenLight border border-emerald-300 text-lime-900 text-[11px] font-bold">
                      {idx + 1}. {c}
                      <button type="button" onClick={() => toggleViaCity(c)} className="ml-0.5 hover:text-rose-700">×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-blue-200 space-y-3">
              <div>
                <div className="text-xs font-bold text-brand-blueDeep">Pickup &amp; Drop Spots Considered for This Ride</div>
                <p className="text-[11px] text-slate-600">Select spots from Source, Via cities, and Destination that passengers can choose when booking.</p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-white border border-blue-200 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-brand-blue">Pickup Spots ({pickupSpots.length} selected)</span>
                    <div className="flex gap-2 text-[11px] font-bold">
                      <button type="button" onClick={() => setPickupSpots(candidatePickupSpots)} className="text-brand-blue">All</button>
                      <button type="button" onClick={() => setPickupSpots([])} className="text-slate-500">Clear</button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {candidatePickupSpots.map((sp) => {
                      const active = pickupSpots.includes(sp);
                      return (
                        <button key={sp} type="button"
                          onClick={() => setPickupSpots((prev) => (prev.includes(sp) ? prev.filter((x) => x !== sp) : [...prev, sp]))}
                          className={active
                            ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-blue text-white border border-brand-blue'
                            : 'px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-600 border border-blue-200'}>
                          {active ? '✓ ' : '+ '}{sp}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-1.5">
                    <input type="text" value={customPickupSpot} onChange={(e) => setCustomPickupSpot(e.target.value)}
                      placeholder="Add custom pickup spot..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-blue-200 text-xs text-slate-900" />
                    <button type="button" onClick={() => {
                      const val = customPickupSpot.trim();
                      if (!val) return;
                      setCustomSpotPool((p) => ({ ...p, pickup: Array.from(new Set([...p.pickup, val])) }));
                      setPickupSpots((prev) => Array.from(new Set([...prev, val])));
                      setCustomPickupSpot('');
                    }} className="px-3 py-1.5 rounded-lg bg-blue-50 text-brand-blue text-xs font-bold">Add</button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white border border-blue-200 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-lime-900">Drop Spots ({dropSpots.length} selected)</span>
                    <div className="flex gap-2 text-[11px] font-bold">
                      <button type="button" onClick={() => setDropSpots(candidateDropSpots)} className="text-brand-blue">All</button>
                      <button type="button" onClick={() => setDropSpots([])} className="text-slate-500">Clear</button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {candidateDropSpots.map((sp) => {
                      const active = dropSpots.includes(sp);
                      return (
                        <button key={sp} type="button"
                          onClick={() => setDropSpots((prev) => (prev.includes(sp) ? prev.filter((x) => x !== sp) : [...prev, sp]))}
                          className={active
                            ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-blue text-white border border-brand-blue'
                            : 'px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-600 border border-blue-200'}>
                          {active ? '✓ ' : '+ '}{sp}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-1.5">
                    <input type="text" value={customDropSpot} onChange={(e) => setCustomDropSpot(e.target.value)}
                      placeholder="Add custom drop spot..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-blue-200 text-xs text-slate-900" />
                    <button type="button" onClick={() => {
                      const val = customDropSpot.trim();
                      if (!val) return;
                      setCustomSpotPool((p) => ({ ...p, drop: Array.from(new Set([...p.drop, val])) }));
                      setDropSpots((prev) => Array.from(new Set([...prev, val])));
                      setCustomDropSpot('');
                    }} className="px-3 py-1.5 rounded-lg bg-blue-50 text-brand-blue text-xs font-bold">Add</button>
                  </div>
                </div>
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
                    {r.via_points && r.via_points.length > 0 && (
                      <div className="text-[11px] font-semibold text-brand-blue">Via: {r.via_points.join(' → ')}</div>
                    )}
                    {(r.pickup_point || r.drop_point) && (
                      <div className="text-[11px] font-semibold text-emerald-800">{r.pickup_point || r.source} → {r.drop_point || r.destination}</div>
                    )}
                    {r.pickup_spots && r.pickup_spots.length > 0 && (
                      <div className="text-[11px] text-slate-600"><strong>Pickup spots ({r.pickup_spots.length}):</strong> {r.pickup_spots.join(', ')}</div>
                    )}
                    {r.drop_spots && r.drop_spots.length > 0 && (
                      <div className="text-[11px] text-slate-600"><strong>Drop spots ({r.drop_spots.length}):</strong> {r.drop_spots.join(', ')}</div>
                    )}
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
                  {b.status !== 'rejected' && (
                    <button type="button" onClick={() => openRejectModal('seat', b.id, `${b.passenger_name} • ${b.seats} Seat(s)`)}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold">Reject</button>
                  )}
                </div>
                {b.status === 'rejected' && b.admin_note && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                    {b.admin_note}
                  </div>
                )}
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
                {p.status === 'rejected' && p.admin_note && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                    {p.admin_note}
                  </div>
                )}
                <div className="flex gap-2 text-xs pt-1">
                  {p.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => token && api.updateParcelStatus(token, p.id, 'approved').then(loadAll)} className="px-3 py-1 rounded-lg bg-brand-blue text-white font-bold">Approve</button>
                      <button type="button" onClick={() => openRejectModal('parcel', p.id, `${p.parcel_type} (${p.source} → ${p.destination})`)} className="px-3 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold">Reject</button>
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
          <div className="glass-panel-dark rounded-2xl p-4 space-y-2">
            <div className="text-xs font-bold text-rose-800">Booking Rejection Reasons (1 per line)</div>
            <textarea rows={5} value={rejectionReasonsText} onChange={(e) => setRejectionReasonsText(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-50 border border-rose-200 text-xs text-slate-900" />
          </div>
          {isSuperAdmin && (
            <div className="glass-panel-dark rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-brand-blueDeep">App Version &amp; Update Policy (Super Admin Only)</div>
                <span className="text-[11px] font-mono text-brand-blue">Config API: /api/v1/config/app-config</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Latest Version Name</label>
                  <input type="text" value={latestVersionName} onChange={(e) => setLatestVersionName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-xs font-mono text-slate-900" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Min Supported Version Name</label>
                  <input type="text" value={minSupportedVersionName} onChange={(e) => setMinSupportedVersionName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-xs font-mono text-slate-900" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Update Enforcement</label>
                  <select value={updatePolicy} onChange={(e) => setUpdatePolicy(e.target.value as 'auto' | 'soft' | 'force' | 'none')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-xs text-slate-900">
                    <option value="auto">Auto (Min = Force, Latest = Soft)</option>
                    <option value="soft">Soft Update (&lt; Latest)</option>
                    <option value="force">Force Update (&lt; Latest)</option>
                    <option value="none">Disabled</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" value={updateMessage} onChange={(e) => setUpdateMessage(e.target.value)} placeholder="Update Message"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-xs text-slate-900" />
                <input type="url" value={updateUrl} onChange={(e) => setUpdateUrl(e.target.value)} placeholder="Store / Update URL"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-xs text-slate-900" />
              </div>
            </div>
          )}
          <button type="button" onClick={handleSaveRules} className="px-6 py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
            Save &amp; Publish Backend Rules
          </button>
        </div>
      )}

      {activeTab === 'users' && isSuperAdmin && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-black text-brand-blueDeep">Users &amp; Role Management</h1>
              <p className="text-xs text-slate-600">
                Search a user by mobile number to assign a role, or switch to the Create User tab.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-2xl bg-blue-50 border border-blue-200 self-start">
              <button
                type="button"
                onClick={() => setUsersSubTab('assign')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  usersSubTab === 'assign' ? 'bg-brand-blue text-white shadow-sm' : 'text-slate-600 hover:text-brand-blue'
                }`}
              >
                Assign Role
              </button>
              <button
                type="button"
                onClick={() => setUsersSubTab('create')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  usersSubTab === 'create' ? 'bg-brand-blue text-white shadow-sm' : 'text-slate-600 hover:text-brand-blue'
                }`}
              >
                Create User
              </button>
            </div>
          </div>

          {usersSubTab === 'create' ? (
            <form onSubmit={handleCreateUser} className="futuristic-card rounded-3xl p-6 space-y-4">
              <h2 className="font-bold text-lg text-brand-blueDeep">Create User Manually</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select value={newRole} onChange={(e) => setNewRole(e.target.value as 'passenger' | 'vendor' | 'helper' | 'admin')}
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm font-semibold text-slate-900">
                  <option value="passenger">Passenger</option>
                  <option value="vendor">Vendor</option>
                  <option value="helper">Helper</option>
                  {isSuperAdmin && <option value="admin">Admin</option>}
                </select>
                <input type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full Name"
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                <input type="tel" inputMode="numeric" pattern="\d{10}" minLength={10} maxLength={10} required value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit Mobile"
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                <input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email Address"
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                <CitySelect value={newCity} onChange={setNewCity}
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900 sm:col-span-2 lg:col-span-1" />
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Initial 6-Digit PIN</label>
                  <PinOtpInput value={newPassword} onChange={setNewPassword} compact ariaLabelPrefix="Initial PIN digit" />
                </div>
              </div>

              {newRole === 'vendor' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input type="text" value={newVehicleName} onChange={(e) => setNewVehicleName(e.target.value)} placeholder="Vehicle Name (e.g. Ertiga AC)"
                    className="px-3 py-2.5 rounded-xl bg-brand-greenLight/40 border border-lime-300 text-sm text-slate-900" />
                  <input type="text" value={newVehicleNumber} onChange={(e) => setNewVehicleNumber(e.target.value)} placeholder="Vehicle Number (e.g. MH 17 AB 1234)"
                    className="px-3 py-2.5 rounded-xl bg-brand-greenLight/40 border border-lime-300 text-sm text-slate-900" />
                </div>
              )}
              {newRole === 'helper' && (
                <input type="text" value={newHub} onChange={(e) => setNewHub(e.target.value)} placeholder="Assigned Hub (e.g. Shrirampur Stand)"
                  className="w-full px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-sm text-slate-900" />
              )}

              <button type="submit" className="px-5 py-2.5 rounded-xl btn-bio-electric text-xs font-bold uppercase">
                Create User
              </button>
            </form>
          ) : (
            <>
              <div className="futuristic-card rounded-3xl p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-brand-blueDeep mb-1">Search User by Mobile Number to Assign Role</label>
                  <div className="flex items-center rounded-xl bg-slate-50 border border-blue-200 overflow-hidden">
                    <span className="px-3 py-2.5 text-xs font-bold text-slate-500 bg-slate-100 border-r border-blue-100 select-none">+91</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={userPhoneSearch}
                      onChange={(e) => setUserPhoneSearch(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="Enter 10-digit mobile number"
                      className="flex-1 min-w-0 px-3 py-2.5 bg-transparent text-sm text-slate-900 outline-none"
                    />
                    {userPhoneSearch && (
                      <button type="button" onClick={() => setUserPhoneSearch('')} className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-brand-blue">
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {['all', 'passenger', 'vendor', 'helper', 'admin', 'superadmin'].map((r) => (
                    <button key={r} type="button" onClick={() => setRoleFilter(r)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize ${
                        roleFilter === r ? 'bg-brand-blue text-white' : 'bg-slate-50 border border-blue-200 text-slate-600'
                      }`}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {allUsers
                  .filter((u) => (roleFilter === 'all' || u.role === roleFilter) && (!userPhoneSearch || u.phone.includes(userPhoneSearch)))
                  .map((u) => {
                    const canModify = u.role !== 'superadmin' && (isSuperAdmin || u.role !== 'admin');
                    return (
                      <div key={u.id} className="glass-panel-dark rounded-2xl p-4 flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-brand-blueDeep">{u.name}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-brand-greenLight text-lime-900">
                              {u.role}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">{u.phone} • {u.email} • {u.city}</div>
                          {u.vehicle_name && <div className="text-xs text-brand-blue mt-0.5">{u.vehicle_name} ({u.vehicle_number})</div>}
                          {u.assigned_hub && <div className="text-xs text-brand-blue mt-0.5">Hub: {u.assigned_hub}</div>}
                        </div>
                        {canModify && (
                          <div className="shrink-0 flex flex-col sm:flex-row gap-2">
                            <button type="button" onClick={() => openRoleModal(u)}
                              className="px-3 py-1.5 rounded-xl btn-cab-green text-xs font-bold">
                              Assign Role
                            </button>
                            <button type="button" onClick={() => openResetPinModal(u)}
                              className="px-3 py-1.5 rounded-xl bg-white border border-blue-200 text-brand-blueDeep text-xs font-bold">
                              Reset PIN
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </>
          )}
        </div>
      )}

      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4">
          <form onSubmit={handleAssignRole} className="futuristic-card rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-brand-blueDeep">Assign Role: {editingUser.name}</h3>
              <button type="button" onClick={() => setEditingUser(null)}>✕</button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Select Role</label>
              <select value={assignRole} onChange={(e) => setAssignRole(e.target.value as 'passenger' | 'vendor' | 'helper' | 'admin')}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                <option value="passenger">Passenger</option>
                <option value="vendor">Vendor</option>
                <option value="helper">Helper</option>
                {isSuperAdmin && <option value="admin">Admin</option>}
              </select>
            </div>
            {assignRole === 'vendor' && (
              <div className="space-y-2">
                <input type="text" value={assignVehicleName} onChange={(e) => setAssignVehicleName(e.target.value)} placeholder="Vehicle Name"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
                <input type="text" value={assignVehicleNumber} onChange={(e) => setAssignVehicleNumber(e.target.value)} placeholder="Vehicle Number"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
              </div>
            )}
            {assignRole === 'helper' && (
              <input type="text" value={assignHub} onChange={(e) => setAssignHub(e.target.value)} placeholder="Assigned Hub"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
            )}
            <button type="submit" className="w-full py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
              Save Assigned Role
            </button>
          </form>
        </div>
      )}

      {resetPinUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4">
          <form onSubmit={handleResetPin} className="futuristic-card rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-brand-blueDeep">Reset &amp; Unlock PIN: {resetPinUser.name}</h3>
              <button type="button" onClick={() => setResetPinUser(null)}>✕</button>
            </div>
            <p className="text-xs text-slate-600">
              Setting a new 6-digit PIN immediately clears any 5-attempt lockout timer for {resetPinUser.phone}.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">New 6-Digit Numeric PIN</label>
              <PinOtpInput value={resetPinValue} onChange={setResetPinValue} autoFocus ariaLabelPrefix="New PIN digit" />
            </div>
            <button type="submit" className="w-full py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
              Save PIN &amp; Unlock Account
            </button>
          </form>
        </div>
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/35 p-4">
          <form onSubmit={handleConfirmReject} className="futuristic-card rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex justify-between items-start gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Admin Decision Required</span>
                <h3 className="text-lg font-bold text-brand-blueDeep">Reject {rejectTarget.kind === 'parcel' ? 'Parcel' : 'Booking'} {rejectTarget.id}</h3>
                <p className="text-xs text-slate-600">{rejectTarget.summary}</p>
              </div>
              <button type="button" onClick={() => setRejectTarget(null)}>✕</button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Rejection *</label>
              <select required value={rejectReason} onChange={(e) => { setRejectReason(e.target.value); setRejectError(''); }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                <option value="">Select rejection reason...</option>
                {(config?.rejection_reasons && config.rejection_reasons.length ? config.rejection_reasons : [...REJECTION_REASONS]).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {rejectReason === 'Other' ? 'Custom Reason *' : 'Additional Note (Optional)'}
              </label>
              <textarea rows={2} value={rejectNote} required={rejectReason === 'Other'}
                onChange={(e) => { setRejectNote(e.target.value); setRejectError(''); }}
                placeholder={rejectReason === 'Other' ? 'Enter custom reason...' : 'Optional details shown to passenger...'}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
            </div>
            {rejectError && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{rejectError}</div>}
            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <button type="button" onClick={() => setRejectTarget(null)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-blue-50 text-brand-blue text-xs font-bold">Cancel</button>
              <button type="submit"
                className="w-full sm:flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase">
                Confirm Rejection
              </button>
            </div>
          </form>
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
