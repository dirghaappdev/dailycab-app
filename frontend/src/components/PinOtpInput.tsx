'use client';

import React, { useEffect, useRef, useState } from 'react';

interface PinOtpInputProps {
  value: string;
  onChange: (pin: string) => void;
  compact?: boolean;
  autoFocus?: boolean;
  ariaLabelPrefix?: string;
}

export default function PinOtpInput({
  value,
  onChange,
  compact = false,
  autoFocus = false,
  ariaLabelPrefix = 'PIN digit',
}: PinOtpInputProps) {
  const [showPin, setShowPin] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const cleanValue = value.replace(/\D/g, '').slice(0, 6);
  const digits = Array.from({ length: 6 }, (_, i) => cleanValue[i] || '');

  useEffect(() => {
    if (autoFocus) {
      const firstEmpty = digits.findIndex((d) => !d);
      const idx = firstEmpty === -1 ? 5 : firstEmpty;
      inputRefs.current[idx]?.focus();
    }
    // Only focus on mount when autoFocus is requested
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus]);

  const updateAt = (index: number, raw: string) => {
    const pasted = raw.replace(/\D/g, '');
    if (pasted.length > 1) {
      const next = [...digits];
      const start = pasted.length === 6 ? 0 : index;
      for (let i = 0; i < pasted.length && start + i < 6; i++) {
        next[start + i] = pasted[i];
      }
      onChange(next.join(''));
      const targetIdx = Math.min(5, start + pasted.length - 1);
      inputRefs.current[targetIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = pasted;
    onChange(next.join(''));
    if (pasted && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        next[index - 1] = '';
        onChange(next.join(''));
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const start = pasted.length === 6 ? 0 : index;
    const next = [...digits];
    for (let i = 0; i < pasted.length && start + i < 6; i++) {
      next[start + i] = pasted[i];
    }
    onChange(next.join(''));
    const focusIdx = Math.min(5, start + pasted.length - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const boxSize = compact
    ? 'flex-1 min-w-0 max-w-[38px] h-10 text-sm'
    : 'flex-1 min-w-0 max-w-[44px] h-11 sm:h-12 text-lg';

  return (
    <div className={`flex items-center flex-nowrap w-full ${compact ? 'gap-1 sm:gap-1.5 max-w-xs' : 'gap-1.5 sm:gap-2 max-w-sm'}`}>
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            inputRefs.current[i] = el;
          }}
          type={showPin ? 'text' : 'password'}
          inputMode="numeric"
          maxLength={1}
          autoComplete="one-time-code"
          aria-label={`${ariaLabelPrefix} ${i + 1} of 6`}
          value={digit}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => updateAt(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={(e) => handlePaste(i, e)}
          className={`${boxSize} rounded-xl border-2 text-center font-mono font-bold text-brand-blueDeep outline-none transition ${
            digit
              ? 'border-brand-blue bg-blue-50/70'
              : 'border-blue-200 bg-slate-50 focus:border-brand-blue focus:bg-white'
          }`}
        />
      ))}
      <button
        type="button"
        onClick={() => setShowPin((prev) => !prev)}
        title={showPin ? 'Hide PIN' : 'Show PIN'}
        aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
        className={`${
          compact ? 'h-10 px-2.5 text-[11px]' : 'h-11 sm:h-12 px-3 text-xs'
        } rounded-xl bg-blue-50 border border-blue-200 text-brand-blueDeep font-semibold hover:bg-blue-100 transition shrink-0`}
      >
        {showPin ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}
