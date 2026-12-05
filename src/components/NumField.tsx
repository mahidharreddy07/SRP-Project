import { useEffect, useId, useState, type ReactNode } from 'react';
import { Bi } from '../data/i18n';

interface Props {
  label?: ReactNode;
  /** Canonical (stored) value. */
  value: number;
  onChange: (canonical: number) => void;
  /** Canonical bounds. */
  min: number;
  max: number;
  integer?: boolean;
  /** Display unit text, e.g. "ft", "₹", "%". */
  unit?: string;
  /** canonical → displayed number (e.g. mm → ft). */
  toDisplay?: (v: number) => number;
  fromDisplay?: (v: number) => number;
  decimals?: number;
  hint?: ReactNode;
  /** Table-cell mode: no label, shorter control. */
  compact?: boolean;
  ariaLabel?: string;
  className?: string;
}

const identity = (v: number) => v;

export function NumField({
  label,
  value,
  onChange,
  min,
  max,
  integer,
  unit,
  toDisplay = identity,
  fromDisplay = identity,
  decimals = 0,
  hint,
  compact,
  ariaLabel,
  className = '',
}: Props) {
  const id = useId();
  const fmt = (v: number) => toDisplay(v).toFixed(decimals);
  const [text, setText] = useState(() => fmt(value));
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<ReactNode>(null);

  // Keep the box in sync with external changes (unit switch, reset, template change).
  useEffect(() => {
    if (!focused) {
      setText(fmt(value));
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, decimals, focused, toDisplay]);

  const dMin = toDisplay(min);
  const dMax = toDisplay(max);
  const tol = 0.5 * Math.pow(10, -decimals); // typed value equal to the rounded bound is accepted
  const rangeText = `${dMin.toFixed(decimals)} – ${dMax.toFixed(decimals)}${unit ? ' ' + unit : ''}`;

  const handle = (raw: string) => {
    setText(raw);
    const s = raw.trim().replace(/,/g, '');
    if (s === '' || !/^-?\d*\.?\d*$/.test(s) || Number.isNaN(Number(s))) {
      setError(<Bi k="val.number" />);
      return;
    }
    const n = Number(s);
    if (integer && !Number.isInteger(n)) {
      setError(<Bi k="val.integer" />);
      return;
    }
    if (n < dMin - tol || n > dMax + tol) {
      setError(
        <>
          <Bi k="cfg.range" />: <span className="num">{rangeText}</span>
        </>,
      );
      return;
    }
    setError(null);
    let canonical = fromDisplay(n);
    canonical = Math.min(max, Math.max(min, canonical));
    if (Math.abs(canonical - value) > 1e-9) onChange(canonical);
  };

  const errId = `${id}-err`;
  return (
    <div className={className}>
      {!compact && label && (
        <label htmlFor={id} className="label mb-1 block">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode={integer ? 'numeric' : 'decimal'}
          autoComplete="off"
          className={`field num pr-10 text-right ${compact ? '!min-h-[36px] text-[13px]' : ''}`}
          value={text}
          aria-label={compact ? ariaLabel : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          onFocus={(e) => {
            setFocused(true);
            e.currentTarget.select();
          }}
          onBlur={() => {
            setFocused(false);
            setText(fmt(value));
            setError(null);
          }}
          onChange={(e) => handle(e.target.value)}
        />
        {unit && (
          <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px] font-semibold text-ink-faint">
            {unit}
          </span>
        )}
      </div>
      {error ? (
        <p id={errId} role="alert" className="mt-1 text-[11px] font-medium text-danger">
          {error}
        </p>
      ) : (
        hint && !compact && <p className="mt-1 text-[11px] text-ink-faint">{hint}</p>
      )}
    </div>
  );
}
