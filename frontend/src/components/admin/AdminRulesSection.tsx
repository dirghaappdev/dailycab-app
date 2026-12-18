'use client';

import React, { useState } from 'react';
import { REJECTION_REASONS } from '@/lib/rejectionReasons';
import type { BackendConfig, ParcelWeightRule } from '@/types';

type RulesSubTab = 'booking' | 'parcel' | 'rejections' | 'rates' | 'points' | 'version' | 'share';

interface Props {
  config: BackendConfig;
  isSuperAdmin: boolean;
  onSaveConfig: (partial: Partial<BackendConfig>, toastMessage?: string) => Promise<void>;
}

interface StringListEditorProps {
  title: string;
  subtitle: string;
  items: string[];
  placeholder: string;
  accentClass: string;
  allowMandatory?: boolean;
  minItems?: number;
  onChange: (nextItems: string[], toastMsg: string) => Promise<void>;
}

function StringListEditor({
  title,
  subtitle,
  items,
  placeholder,
  accentClass,
  allowMandatory = false,
  minItems = 0,
  onChange,
}: StringListEditorProps) {
  const [newValue, setNewValue] = useState('');
  const [newMandatory, setNewMandatory] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editMandatory, setEditMandatory] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newValue.trim();
    if (!clean) {
      setErrorMsg('This field is required.');
      return;
    }
    const formatted = allowMandatory && newMandatory ? `[Required] ${clean.replace(/^\[required\]\s*/i, '')}` : clean;
    if (items.some((x) => x.trim().toLowerCase() === formatted.toLowerCase())) {
      setErrorMsg('This item already exists.');
      return;
    }
    setErrorMsg('');
    setNewValue('');
    setNewMandatory(false);
    await onChange([...items, formatted], 'Item added & published!');
  };

  const startEdit = (idx: number, raw: string) => {
    const isReq = allowMandatory && /^\[required\]\s*/i.test(raw);
    setEditingIdx(idx);
    setEditValue(isReq ? raw.replace(/^\[required\]\s*/i, '') : raw);
    setEditMandatory(isReq);
    setErrorMsg('');
  };

  const handleSaveEdit = async (e: React.FormEvent, idx: number) => {
    e.preventDefault();
    const clean = editValue.trim();
    if (!clean) {
      setErrorMsg('Item text is required.');
      return;
    }
    const next = [...items];
    next[idx] = allowMandatory && editMandatory ? `[Required] ${clean.replace(/^\[required\]\s*/i, '')}` : clean;
    setEditingIdx(null);
    setErrorMsg('');
    await onChange(next, 'Item updated & published!');
  };

  const handleDelete = async (idx: number) => {
    if (items.length <= minItems) {
      setErrorMsg(`At least ${minItems} item must remain configured.`);
      return;
    }
    setErrorMsg('');
    setEditingIdx(null);
    await onChange(items.filter((_, i) => i !== idx), 'Item removed.');
  };

  return (
    <div className="futuristic-card rounded-3xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className={`font-bold text-base ${accentClass}`}>{title}</h2>
          <p className="text-[11px] text-slate-600">{subtitle}</p>
        </div>
        <span className="self-start sm:self-auto px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold text-brand-blue">
          {items.length} Item{items.length === 1 ? '' : 's'}
        </span>
      </div>

      <form onSubmit={handleAdd} className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-blue-200">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1">
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              New Item <span className="text-rose-600">* (Required)</span>
            </label>
            <input
              type="text"
              required
              value={newValue}
              onChange={(e) => {
                setNewValue(e.target.value);
                setErrorMsg('');
              }}
              placeholder={placeholder}
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900"
            />
          </div>
          <div className="flex items-end">
            <button type="submit" className="w-full sm:w-auto px-4 py-2 rounded-xl btn-bio-electric font-bold text-xs uppercase">
              + Add
            </button>
          </div>
        </div>
        {allowMandatory && (
          <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={newMandatory} onChange={(e) => setNewMandatory(e.target.checked)} />
            <span>Mark as <strong>Mandatory / Required</strong> rule</span>
          </label>
        )}
        {errorMsg && <div className="text-[11px] font-semibold text-rose-600">{errorMsg}</div>}
      </form>

      <div className="space-y-2">
        {items.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
            No items configured yet. Use the required field above to add one.
          </div>
        ) : (
          items.map((raw, idx) => {
            const isReq = allowMandatory && /^\[required\]\s*/i.test(raw);
            const display = isReq ? raw.replace(/^\[required\]\s*/i, '') : raw;

            if (editingIdx === idx) {
              return (
                <form key={idx} onSubmit={(e) => handleSaveEdit(e, idx)} className="p-3 rounded-2xl bg-blue-50/80 border-2 border-brand-blue space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-brand-blueDeep mb-1">
                      Edit Item #{idx + 1} <span className="text-rose-600">* (Required)</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {allowMandatory ? (
                      <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={editMandatory} onChange={(e) => setEditMandatory(e.target.checked)} />
                        <span>Mandatory / Required rule</span>
                      </label>
                    ) : <span />}
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setEditingIdx(null)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs font-bold text-slate-600">
                        Cancel
                      </button>
                      <button type="submit" className="px-3.5 py-1.5 rounded-lg btn-bio-electric text-xs font-bold">
                        Save
                      </button>
                    </div>
                  </div>
                </form>
              );
            }

            return (
              <div key={idx} className="p-3 rounded-2xl bg-white border border-blue-100 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span className="w-6 h-6 rounded-lg bg-blue-50 text-brand-blue text-[11px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="text-xs text-slate-800 break-words flex-1">
                    {isReq && (
                      <span className="inline-block mr-1.5 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black uppercase">
                        Required
                      </span>
                    )}
                    <span>{display}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => startEdit(idx, raw)}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 text-brand-blue text-[11px] font-bold">
                    Edit
                  </button>
                  <button type="button" onClick={() => handleDelete(idx)}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold">
                    Delete
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function AdminRulesSection({ config, isSuperAdmin, onSaveConfig }: Props) {
  const [subTab, setSubTab] = useState<RulesSubTab | null>(null);

  // Rates state
  const [newWeightLabel, setNewWeightLabel] = useState('');
  const [newWeightMin, setNewWeightMin] = useState('');
  const [newWeightMax, setNewWeightMax] = useState('');
  const [editingWeightIdx, setEditingWeightIdx] = useState<number | null>(null);
  const [editWeight, setEditWeight] = useState<ParcelWeightRule>({ id: '', label: '', minPrice: 0, maxPrice: 0 });

  // Pickup / Drop points state
  const [newCity, setNewCity] = useState('');
  const [newSpot, setNewSpot] = useState('');
  const [spotDrafts, setSpotDrafts] = useState<Record<string, string>>({});
  const [editingSpot, setEditingSpot] = useState<{ city: string; idx: number; value: string } | null>(null);

  // App Version state (separate Force Update & Soft Update version codes)
  const [softEnabled, setSoftEnabled] = useState(
    config.soft_update_enabled !== undefined ? Boolean(config.soft_update_enabled) : config.update_policy === 'soft'
  );
  const [softCode, setSoftCode] = useState(Number(config.soft_update_version_code || config.version_code || 30));
  const [softMsg, setSoftMsg] = useState(
    config.soft_update_message || config.update_message || 'A new update of DailyCab is available. Tap OK to continue.'
  );
  const [forceEnabled, setForceEnabled] = useState(
    config.force_update_enabled !== undefined ? Boolean(config.force_update_enabled) : config.update_policy === 'force'
  );
  const [forceCode, setForceCode] = useState(Number(config.force_update_version_code || 25));
  const [forceMsg, setForceMsg] = useState(
    config.force_update_message || config.update_message || 'Please update the DailyCab application from the store to continue.'
  );
  const [androidStoreUrl, setAndroidStoreUrl] = useState(
    config.android_store_url || config.update_url || 'https://play.google.com/store/apps/details?id=in.co.dailycab'
  );
  const [iosStoreUrl, setIosStoreUrl] = useState(
    config.ios_store_url || 'https://apps.apple.com/app/dailycab'
  );
  const [shareAppTitle, setShareAppTitle] = useState(
    config.share_app_title || 'DailyCab — Daily Cab & Parcel App'
  );
  const [shareAppMessage, setShareAppMessage] = useState(
    config.share_app_message || 'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!'
  );
  const [shareAppUrl, setShareAppUrl] = useState(
    config.share_app_url || 'https://dailycab.co.in'
  );

  const reasons = config.rejection_reasons && config.rejection_reasons.length > 0 ? config.rejection_reasons : [...REJECTION_REASONS];
  const routePoints = config.route_points || {};
  const badgeParts: string[] = [];
  if (forceEnabled) badgeParts.push(`Force ≤ ${forceCode}`);
  if (softEnabled) badgeParts.push(`Soft ≤ ${softCode}`);
  const versionBadge = badgeParts.length ? badgeParts.join(' • ') : 'Disabled';

  const menuRows: Array<{ id: RulesSubTab; label: string; desc: string; badge: string }> = [
    { id: 'booking', label: 'Booking Rules', desc: 'Passenger seat booking rules & mandatory checks', badge: `${config.booking_rules.length} rules` },
    { id: 'parcel', label: 'Parcel Rules', desc: 'Parcel packaging, verification & transit rules', badge: `${config.parcel_rules.length} rules` },
    { id: 'rejections', label: 'Rejection Reasons', desc: 'Reasons required when rejecting a ride or parcel', badge: `${reasons.length} reasons` },
    { id: 'rates', label: 'Parcel Rates', desc: 'Weight slabs & probable fare ranges', badge: `${config.parcel_weights.length} tiers` },
    { id: 'points', label: 'Pickup & Drop Points', desc: 'Predefined city boarding and drop-off spots', badge: `${Object.keys(routePoints).length} cities` },
  ];
  if (isSuperAdmin) {
    menuRows.push({
      id: 'version',
      label: 'App Version',
      desc: 'Soft update & force update version codes',
      badge: versionBadge,
    });
    menuRows.push({
      id: 'share',
      label: 'Share App Content',
      desc: 'Message auto-populated when users share app with contacts',
      badge: 'Super Admin',
    });
  }

  const handleAddWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newWeightLabel.trim();
    const minPrice = Number(newWeightMin);
    const maxPrice = Math.max(minPrice, Number(newWeightMax));
    if (!label || !minPrice) return;
    const next = [...config.parcel_weights, { id: `w_${Date.now()}`, label, minPrice, maxPrice }];
    setNewWeightLabel('');
    setNewWeightMin('');
    setNewWeightMax('');
    await onSaveConfig({ parcel_weights: next }, 'Parcel weight tier added!');
  };

  const handleSaveWeightEdit = async (e: React.FormEvent, idx: number) => {
    e.preventDefault();
    const next = [...config.parcel_weights];
    next[idx] = { ...editWeight, minPrice: Number(editWeight.minPrice), maxPrice: Math.max(Number(editWeight.minPrice), Number(editWeight.maxPrice)) };
    setEditingWeightIdx(null);
    await onSaveConfig({ parcel_weights: next }, 'Parcel weight tier updated!');
  };

  const handleAddRouteSpot = async (e: React.FormEvent, forcedCity?: string) => {
    e.preventDefault();
    const cityVal = (forcedCity || newCity).trim();
    const spotVal = (forcedCity ? spotDrafts[forcedCity] || '' : newSpot).trim();
    if (!cityVal || !spotVal) return;
    const next = { ...routePoints };
    const key = Object.keys(next).find((k) => k.toLowerCase() === cityVal.toLowerCase()) || cityVal;
    const existing = Array.isArray(next[key]) ? [...next[key]] : [];
    if (!existing.some((p) => p.toLowerCase() === spotVal.toLowerCase())) existing.push(spotVal);
    next[key] = existing;
    if (forcedCity) setSpotDrafts((prev) => ({ ...prev, [forcedCity]: '' }));
    else {
      setNewCity('');
      setNewSpot('');
    }
    await onSaveConfig({ route_points: next }, `Added "${spotVal}" to ${key}.`);
  };

  if (!subTab) {
    return (
      <div className="space-y-5 max-w-2xl">
        <div>
          <h1 className="text-2xl font-black text-brand-blueDeep">Rules, Rates &amp; App Config</h1>
          <p className="text-xs text-slate-600">Select a category below to manage individual rules, rates, pickup spots, or app version policy.</p>
        </div>
        <div className="futuristic-card rounded-3xl p-5 sm:p-6 divide-y divide-blue-100 text-sm">
          {menuRows.map((row, idx) => (
            <button key={row.id} type="button" onClick={() => setSubTab(row.id)}
              className={`w-full py-3.5 ${idx === 0 ? 'pt-1' : ''} ${idx === menuRows.length - 1 ? 'pb-1' : ''} flex items-center justify-between gap-3 text-left hover:text-brand-blue transition`}>
              <div className="min-w-0">
                <div className="font-bold text-brand-blueDeep">{row.label}</div>
                <div className="text-xs text-slate-500 truncate">{row.desc}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">{row.badge}</span>
                <span className="text-xs text-slate-400">›</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const activeRow = menuRows.find((r) => r.id === subTab);

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setSubTab(null)}
          className="w-9 h-9 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-brand-blueDeep flex items-center justify-center shrink-0">
          ←
        </button>
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Rules, Rates &amp; App Config</div>
          <h1 className="text-2xl font-black text-brand-blueDeep">{activeRow?.label || 'Details'}</h1>
        </div>
      </div>

      {subTab === 'booking' && (
        <StringListEditor
          title="Seat Booking Rules"
          subtitle="Shown to passengers during seat booking confirmation."
          items={config.booking_rules}
          placeholder="e.g. Carry valid photo ID during boarding"
          accentClass="text-brand-blue"
          allowMandatory
          onChange={(next, msg) => onSaveConfig({ booking_rules: next }, msg)}
        />
      )}

      {subTab === 'parcel' && (
        <StringListEditor
          title="Parcel Booking Rules"
          subtitle="Shown before parcel booking confirmation."
          items={config.parcel_rules}
          placeholder="e.g. Sender phone must remain reachable"
          accentClass="text-lime-900"
          allowMandatory
          onChange={(next, msg) => onSaveConfig({ parcel_rules: next }, msg)}
        />
      )}

      {subTab === 'rejections' && (
        <StringListEditor
          title="Booking Rejection Reasons"
          subtitle="Admins must pick one of these when rejecting a ride or parcel."
          items={reasons}
          placeholder="e.g. Incorrect Pickup Address"
          accentClass="text-rose-800"
          minItems={1}
          onChange={(next, msg) => onSaveConfig({ rejection_reasons: next }, msg)}
        />
      )}

      {subTab === 'rates' && (
        <div className="futuristic-card rounded-3xl p-5 space-y-4">
          <h2 className="font-bold text-base text-brand-blueDeep">Parcel Weight Probable Rate Ranges (₹)</h2>
          <form onSubmit={handleAddWeight} className="p-3.5 rounded-2xl bg-slate-50 border border-blue-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-6">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Weight Label *</label>
              <input type="text" required value={newWeightLabel} onChange={(e) => setNewWeightLabel(e.target.value)}
                placeholder="e.g. 30 – 50 kg (Large Crate)" className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Min ₹ *</label>
              <input type="number" min={10} required value={newWeightMin} onChange={(e) => setNewWeightMin(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Max ₹ *</label>
              <input type="number" min={10} required value={newWeightMax} onChange={(e) => setNewWeightMax(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900" />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="w-full px-4 py-2 rounded-xl btn-bio-electric font-bold text-xs uppercase">+ Add</button>
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {config.parcel_weights.map((w, idx) => (
              editingWeightIdx === idx ? (
                <form key={w.id} onSubmit={(e) => handleSaveWeightEdit(e, idx)} className="p-4 rounded-2xl bg-blue-50/80 border-2 border-brand-blue space-y-2.5">
                  <input type="text" required value={editWeight.label} onChange={(e) => setEditWeight((prev) => ({ ...prev, label: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs text-slate-900" />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" min={10} required value={editWeight.minPrice} onChange={(e) => setEditWeight((prev) => ({ ...prev, minPrice: Number(e.target.value) }))}
                      className="px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs text-slate-900" />
                    <input type="number" min={10} required value={editWeight.maxPrice} onChange={(e) => setEditWeight((prev) => ({ ...prev, maxPrice: Number(e.target.value) }))}
                      className="px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs text-slate-900" />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setEditingWeightIdx(null)} className="px-3 py-1 rounded-lg bg-white text-xs font-bold text-slate-600">Cancel</button>
                    <button type="submit" className="px-3.5 py-1 rounded-lg btn-bio-electric text-xs font-bold">Save</button>
                  </div>
                </form>
              ) : (
                <div key={w.id} className="p-4 rounded-2xl bg-white border border-blue-200 flex justify-between items-start gap-2">
                  <div>
                    <div className="text-xs font-bold text-brand-blueDeep">{w.label}</div>
                    <div className="text-sm font-black text-brand-blue mt-1">₹{w.minPrice} – ₹{w.maxPrice}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => { setEditingWeightIdx(idx); setEditWeight({ ...w }); }}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 text-brand-blue text-[11px] font-bold">Edit</button>
                    <button type="button" onClick={() => {
                      if (config.parcel_weights.length <= 1) return;
                      onSaveConfig({ parcel_weights: config.parcel_weights.filter((_, i) => i !== idx) }, 'Weight tier deleted.');
                    }} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold">Delete</button>
                  </div>
                </div>
              )
            ))}
          </div>
        </div>
      )}

      {subTab === 'points' && (
        <div className="space-y-4">
          <form onSubmit={(e) => handleAddRouteSpot(e)} className="futuristic-card rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">City Name *</label>
              <input type="text" required value={newCity} onChange={(e) => setNewCity(e.target.value)}
                placeholder="e.g. Shrirampur" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-xs text-slate-900" />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Spot Name *</label>
              <input type="text" required value={newSpot} onChange={(e) => setNewSpot(e.target.value)}
                placeholder="e.g. Belapur Road Corner" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-xs text-slate-900" />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="w-full px-4 py-2 rounded-xl btn-bio-electric font-bold text-xs uppercase">+ Add</button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {Object.entries(routePoints).map(([cityKey, pts]) => (
              <div key={cityKey} className="glass-panel-dark rounded-2xl p-4 space-y-2.5">
                <div className="flex justify-between items-center">
                  <div className="font-bold text-sm text-brand-blueDeep">{cityKey} ({pts.length})</div>
                  <button type="button" onClick={() => {
                    if (Object.keys(routePoints).length <= 1) return;
                    const next = { ...routePoints };
                    delete next[cityKey];
                    onSaveConfig({ route_points: next }, `Removed ${cityKey} route points.`);
                  }} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold">Delete City</button>
                </div>
                <div className="space-y-1.5">
                  {pts.map((pt, idx) => (
                    editingSpot && editingSpot.city === cityKey && editingSpot.idx === idx ? (
                      <form key={idx} onSubmit={async (e) => {
                        e.preventDefault();
                        const val = editingSpot.value.trim();
                        if (!val) return;
                        const next = { ...routePoints, [cityKey]: pts.map((x, i) => (i === idx ? val : x)) };
                        setEditingSpot(null);
                        await onSaveConfig({ route_points: next }, 'Spot updated!');
                      }} className="flex gap-1.5">
                        <input type="text" required value={editingSpot.value} onChange={(e) => setEditingSpot({ city: cityKey, idx, value: e.target.value })}
                          className="flex-1 px-3 py-1 rounded-lg bg-white border border-brand-blue text-xs text-slate-900" />
                        <button type="submit" className="px-2.5 py-1 rounded-lg btn-bio-electric text-[11px] font-bold">Save</button>
                        <button type="button" onClick={() => setEditingSpot(null)} className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold">Cancel</button>
                      </form>
                    ) : (
                      <div key={idx} className="px-3 py-2 rounded-xl bg-slate-50 border border-blue-100 flex justify-between items-center text-xs">
                        <span>{pt}</span>
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => setEditingSpot({ city: cityKey, idx, value: pt })}
                            className="px-2 py-0.5 rounded bg-blue-50 text-brand-blue text-[11px] font-bold">Edit</button>
                          <button type="button" onClick={() => {
                            const nextPts = pts.filter((_, i) => i !== idx);
                            const next = { ...routePoints };
                            if (nextPts.length === 0) delete next[cityKey];
                            else next[cityKey] = nextPts;
                            onSaveConfig({ route_points: next }, 'Spot deleted.');
                          }} className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 text-[11px] font-bold">Delete</button>
                        </div>
                      </div>
                    )
                  ))}
                </div>
                <form onSubmit={(e) => handleAddRouteSpot(e, cityKey)} className="flex gap-1.5 pt-1">
                  <input type="text" required value={spotDrafts[cityKey] || ''} onChange={(e) => setSpotDrafts((prev) => ({ ...prev, [cityKey]: e.target.value }))}
                    placeholder={`Add spot to ${cityKey}...`} className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs text-slate-900" />
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-blue-50 text-brand-blue text-xs font-bold">+ Add</button>
                </form>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'version' && isSuperAdmin && (
        <form onSubmit={(e) => {
          e.preventDefault();
          const sCode = Math.max(1, Math.floor(Number(softCode) || 30));
          const fCode = Math.max(1, Math.floor(Number(forceCode) || 25));
          onSaveConfig({
            soft_update_enabled: softEnabled,
            soft_update_version_code: sCode,
            soft_update_message: softMsg.trim(),
            force_update_enabled: forceEnabled,
            force_update_version_code: fCode,
            force_update_message: forceMsg.trim(),
            version_code: Math.max(sCode, fCode),
            update_policy: forceEnabled ? 'force' : (softEnabled ? 'soft' : 'none'),
            android_store_url: androidStoreUrl.trim(),
            ios_store_url: iosStoreUrl.trim(),
            update_url: androidStoreUrl.trim(),
          }, 'App version & Soft/Force update settings saved!');
        }} className="futuristic-card rounded-3xl p-5 space-y-4 max-w-3xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-brand-blueDeep">Soft &amp; Force Update Version Codes (Super Admin Only)</div>
              <div className="text-[11px] text-slate-600">Applies to Android (APK) &amp; iOS (IPA) apps only; web always loads the latest version.</div>
            </div>
            <span className="text-[11px] font-mono text-brand-blue">/api/v1/config/app-config</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-rose-800">Force Update</span>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-rose-800 cursor-pointer">
                  <input type="checkbox" checked={forceEnabled} onChange={(e) => setForceEnabled(e.target.checked)} />
                  <span>Enabled</span>
                </label>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Force Update Version Code *</label>
                <input type="number" min={1} step={1} required value={forceCode} onChange={(e) => setForceCode(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-rose-200 text-xs font-mono text-slate-900" />
              </div>
              <input type="text" required value={forceMsg} onChange={(e) => setForceMsg(e.target.value)} placeholder="Force Update Message"
                className="w-full px-3 py-2 rounded-xl bg-white border border-rose-200 text-xs text-slate-900" />
            </div>
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-brand-blueDeep">Soft Update</span>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-brand-blue cursor-pointer">
                  <input type="checkbox" checked={softEnabled} onChange={(e) => setSoftEnabled(e.target.checked)} />
                  <span>Enabled</span>
                </label>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Soft Update Version Code *</label>
                <input type="number" min={1} step={1} required value={softCode} onChange={(e) => setSoftCode(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs font-mono text-slate-900" />
              </div>
              <input type="text" required value={softMsg} onChange={(e) => setSoftMsg(e.target.value)} placeholder="Soft Update Message"
                className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Google Play Store URL (Android)</label>
              <input type="url" required value={androidStoreUrl} onChange={(e) => setAndroidStoreUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-xs font-mono text-slate-900" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Apple App Store URL (iOS)</label>
              <input type="url" required value={iosStoreUrl} onChange={(e) => setIosStoreUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-blue-200 text-xs font-mono text-slate-900" />
            </div>
          </div>
          <button type="submit" className="px-6 py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
            Save Version Policy
          </button>
        </form>
      )}

      {subTab === 'share' && isSuperAdmin && (
        <form onSubmit={(e) => {
          e.preventDefault();
          const cleanedMsg = shareAppMessage.trim();
          const cleanedUrl = shareAppUrl.trim();
          if (!cleanedMsg || !cleanedUrl) return;
          onSaveConfig({
            share_app_title: shareAppTitle.trim() || 'DailyCab — Daily Cab & Parcel App',
            share_app_message: cleanedMsg,
            share_app_url: cleanedUrl,
          }, 'Share app link & message updated for all users!');
        }} className="futuristic-card rounded-3xl p-5 space-y-4 max-w-3xl">
          <div>
            <div className="text-sm font-bold text-brand-blueDeep">Share App Content &amp; Link (Super Admin Only)</div>
            <div className="text-[11px] text-slate-600">Configure the application link and invite message auto-populated inside OS Share Intent (WhatsApp, Teams, SMS, etc.) when users tap Settings &rarr; Share App.</div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Application Link to Share *</label>
            <input type="url" required value={shareAppUrl} onChange={(e) => setShareAppUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm font-mono text-slate-900" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Share Sheet Title</label>
            <input type="text" required value={shareAppTitle} onChange={(e) => setShareAppTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Predefined Invite Message Content *</label>
            <textarea rows={3} required value={shareAppMessage} onChange={(e) => setShareAppMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900" />
          </div>
          <div className="rounded-2xl p-3.5 bg-blue-50/70 border border-blue-200 text-xs text-slate-700 whitespace-pre-line">
            <div className="text-[10px] font-bold uppercase text-brand-blue mb-1">Pre-Filled Share Intent Preview</div>
            {shareAppMessage.includes(shareAppUrl) ? shareAppMessage : `${shareAppMessage}\n${shareAppUrl}`}
          </div>
          <button type="submit" className="px-6 py-3 rounded-xl btn-bio-electric text-xs font-bold uppercase">
            Save Share Content
          </button>
        </form>
      )}
    </div>
  );
}
