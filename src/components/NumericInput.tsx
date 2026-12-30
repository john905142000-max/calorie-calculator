import React, { useEffect, useRef, useState } from 'react';

interface NumericInputProps {
  value: number | null;
  onChange?: (val: number) => void;
  onNullableChange?: (val: number | null) => void;
  allowDecimal?: boolean;
  min?: number;
  max?: number;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  'aria-label'?: string;
}

export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  onNullableChange,
  allowDecimal = true,
  min,
  max,
  className,
  style,
  placeholder,
  'aria-label': ariaLabel,
}) => {
  const formatVal = (v: number | null) => (v === null || !Number.isFinite(v) ? '' : String(v));
  const [display, setDisplay] = useState<string>(() => formatVal(value));
  const lastEmittedRef = useRef<number | null>(value);

  useEffect(() => {
    if (value !== lastEmittedRef.current) {
      lastEmittedRef.current = value;
      setDisplay(formatVal(value));
    }
  }, [value]);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (display === '0') {
      e.currentTarget.select();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    let cleaned: string;
    if (allowDecimal) {
      cleaned = raw.replace(/[^0-9.]/g, '');
      const firstDot = cleaned.indexOf('.');
      if (firstDot !== -1) {
        cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
      }
    } else {
      cleaned = raw.replace(/[^0-9]/g, '');
    }

    // Strip leading zeros before digits (e.g. "03" -> "3", "00" -> "0") while preserving "0." / "0.25"
    cleaned = cleaned.replace(/^0+(?=\d)/, '');
    setDisplay(cleaned);

    if (cleaned === '' || cleaned === '.') {
      if (onNullableChange) {
        lastEmittedRef.current = null;
        onNullableChange(null);
      } else if (onChange) {
        lastEmittedRef.current = 0;
        onChange(0);
      }
      return;
    }

    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) {
      if (onNullableChange) {
        lastEmittedRef.current = parsed;
        onNullableChange(parsed);
      } else if (onChange) {
        lastEmittedRef.current = parsed;
        onChange(parsed);
      }
    }
  };

  const handleBlur = () => {
    if (display === '' || display === '.') {
      if (onNullableChange) {
        lastEmittedRef.current = null;
        setDisplay('');
        onNullableChange(null);
      } else if (onChange) {
        const fallback = min !== undefined ? Math.max(0, min) : 0;
        lastEmittedRef.current = fallback;
        setDisplay(String(fallback));
        onChange(fallback);
      }
      return;
    }

    let num = Number(display);
    if (!Number.isFinite(num)) num = min ?? 0;
    if (min !== undefined && num < min) num = min;
    if (max !== undefined && num > max) num = max;

    const str = String(num);
    setDisplay(str);
    lastEmittedRef.current = num;
    if (onNullableChange) onNullableChange(num);
    else if (onChange) onChange(num);
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      className={className}
      style={style}
      placeholder={placeholder}
      aria-label={ariaLabel}
      value={display}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
};
