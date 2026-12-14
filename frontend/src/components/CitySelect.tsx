'use client';

import React from 'react';
import { ALL_MAHARASHTRA_CITIES, MAHARASHTRA_CITIES } from '@/lib/maharashtraCities';

interface CitySelectProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  autoComplete?: string;
  className?: string;
  placeholder?: string;
}

export default function CitySelect({
  value,
  onChange,
  required = true,
  autoComplete,
  className = 'w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900',
  placeholder = 'Select city (Maharashtra)'
}: CitySelectProps) {
  const trimmed = value.trim();
  const isCustomCity = Boolean(trimmed && !ALL_MAHARASHTRA_CITIES.includes(trimmed));

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      autoComplete={autoComplete}
      className={className}
    >
      <option value="">{placeholder}</option>
      {isCustomCity && <option value={trimmed}>{trimmed}</option>}
      {MAHARASHTRA_CITIES.map((group) => (
        <optgroup key={group.tier} label={group.tier}>
          {group.cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
