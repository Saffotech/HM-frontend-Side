import { forwardRef, useState, useRef, useEffect, useCallback, useId, useMemo, useImperativeHandle } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import './DateInput.css';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function parseYmd(value) {
  const ymd = String(value ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y
    || date.getMonth() !== m - 1
    || date.getDate() !== d
  ) {
    return null;
  }
  return date;
}

function toYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplay(ymd) {
  const date = parseYmd(ymd);
  if (!date) return '';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function clockFromBound(bound) {
  if (typeof bound !== 'string' || bound.length < 16) return null;
  const [hour, minute] = bound.slice(11, 16).split(':').map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  return { hour, minute };
}

function clampClock(ymd, hour, minute, min, max) {
  let nextHour = hour;
  let nextMinute = minute;
  const stamp = () => `${ymd}T${pad2(nextHour)}:${pad2(nextMinute)}`;
  if (typeof max === 'string' && max.length >= 16 && ymd === max.slice(0, 10) && stamp() > max.slice(0, 16)) {
    const bound = clockFromBound(max);
    if (bound) {
      nextHour = bound.hour;
      nextMinute = bound.minute;
    }
  }
  if (typeof min === 'string' && min.length >= 16 && ymd === min.slice(0, 10) && stamp() < min.slice(0, 16)) {
    const bound = clockFromBound(min);
    if (bound) {
      nextHour = bound.hour;
      nextMinute = bound.minute;
    }
  }
  return { hour: nextHour, minute: nextMinute };
}

function daysInMonth(month, year) {
  const m = Number(month);
  if (!Number.isFinite(m) || m < 1 || m > 12) return 31;
  const y = String(year ?? '').length === 4 ? Number(year) : 2024;
  if (!Number.isFinite(y)) return 31;
  return new Date(y, m, 0).getDate();
}

/**
 * Digits only → DD/MM/YYYY.
 * Day cannot exceed 31 (or that month’s last day); month cannot exceed 12.
 */
function maskDateInput(raw) {
  let digits = String(raw ?? '').replace(/\D/g, '').slice(0, 8);
  if (!digits) return '';

  let day = digits[0];
  let rest = digits.slice(1);
  if (Number(day) > 3) {
    day = pad2(Number(day));
  } else if (rest.length) {
    day += rest[0];
    rest = rest.slice(1);
    let n = Number(day);
    if (!Number.isFinite(n) || n < 1) n = 1;
    if (n > 31) n = 31;
    day = pad2(n);
  }
  if (!rest.length) return day;

  let month = rest[0];
  rest = rest.slice(1);
  if (Number(month) > 1) {
    month = pad2(Number(month));
  } else if (rest.length) {
    month += rest[0];
    rest = rest.slice(1);
    let n = Number(month);
    if (!Number.isFinite(n) || n < 1) n = 1;
    if (n > 12) n = 12;
    month = pad2(n);
  }

  const year = rest.slice(0, 4);
  if (day.length === 2 && month.length === 2) {
    const maxDay = daysInMonth(month, year);
    let n = Number(day);
    if (n > maxDay) day = pad2(maxDay);
  }

  if (month.length === 1) return `${day}/${month}`;
  if (!year) return `${day}/${month}`;
  return `${day}/${month}/${year}`;
}

/** Digits only → DD/MM/YYYY HH:mm (hours 0–23, minutes 0–59). */
function maskDatetimeInput(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '').slice(0, 12);
  const datePart = maskDateInput(digits.slice(0, 8));
  const dateDigitCount = datePart.replace(/\D/g, '').length;
  const timeDigits = digits.slice(dateDigitCount);
  if (!timeDigits) return datePart;

  let hour = timeDigits[0];
  let rest = timeDigits.slice(1);
  if (Number(hour) > 2) {
    hour = pad2(Number(hour));
  } else if (rest.length) {
    hour += rest[0];
    rest = rest.slice(1);
    let n = Number(hour);
    if (!Number.isFinite(n) || n < 0) n = 0;
    if (n > 23) n = 23;
    hour = pad2(n);
  }
  if (!rest.length) return `${datePart} ${hour}`;

  let minute = rest.slice(0, 2);
  if (minute.length === 2) {
    let n = Number(minute);
    if (!Number.isFinite(n) || n < 0) n = 0;
    if (n > 59) n = 59;
    minute = pad2(n);
  }
  return `${datePart} ${hour}:${minute}`;
}

function currentTimeHm() {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

function parseDatetimeLocal(value) {
  if (!value) return { date: '', time: '' };
  const [date, timePart] = value.split('T');
  return {
    date: date || '',
    time: timePart ? timePart.slice(0, 5) : '',
  };
}

function toDatetimeLocal(date, time) {
  if (!date) return '';
  const hm = time && /^\d{2}:\d{2}$/.test(time) ? time : '00:00';
  return `${date}T${hm}`;
}

function formatDatetimeDisplay(value) {
  const { date, time } = parseDatetimeLocal(value);
  const d = formatDisplay(date);
  if (!d) return '';
  return time ? `${d} ${time}` : d;
}

/** Parse typed dd/mm/yyyy, dd-mm-yyyy, or yyyy-mm-dd → YYYY-MM-DD or null */
function parseTypedDate(raw) {
  const s = raw.trim();
  if (!s) return '';

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return parseYmd(s) ? s : null;
  }

  const match = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) {
    return null;
  }
  return toYmd(date);
}

/** Parse typed date/time → { date, time } or null */
function parseTypedDatetime(raw) {
  const s = raw.trim();
  if (!s) return { date: '', time: '' };

  const dtMatch = s.match(
    /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\s*,?\s*(\d{1,2}):(\d{2})$/,
  );
  if (dtMatch) {
    const day = Number(dtMatch[1]);
    const month = Number(dtMatch[2]);
    const year = Number(dtMatch[3]);
    const hour = Number(dtMatch[4]);
    const minute = Number(dtMatch[5]);
    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year
      || date.getMonth() !== month - 1
      || date.getDate() !== day
      || hour < 0
      || hour > 23
      || minute < 0
      || minute > 59
    ) {
      return null;
    }
    return { date: toYmd(date), time: `${pad2(hour)}:${pad2(minute)}` };
  }

  const dateOnly = parseTypedDate(s);
  if (dateOnly === null) return null;
  return { date: dateOnly, time: '' };
}

function isSameDay(a, b) {
  return (
    a
    && b
    && a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate()
  );
}

function buildCalendarDays(viewYear, viewMonth) {
  const first = new Date(viewYear, viewMonth, 1);
  const startOffset = first.getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrev = new Date(viewYear, viewMonth, 0).getDate();
  const cells = [];

  for (let i = startOffset - 1; i >= 0; i -= 1) {
    const day = daysInPrev - i;
    cells.push({ date: new Date(viewYear, viewMonth - 1, day), outside: true });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ date: new Date(viewYear, viewMonth, day), outside: false });
  }
  let nextDay = 1;
  while (cells.length < 42) {
    cells.push({ date: new Date(viewYear, viewMonth + 1, nextDay), outside: true });
    nextDay += 1;
  }
  return cells;
}

function isBeforeDay(date, minYmd) {
  const min = parseYmd(minYmd);
  if (!min) return false;
  return date < new Date(min.getFullYear(), min.getMonth(), min.getDate());
}

function isAfterDay(date, maxYmd) {
  const max = parseYmd(maxYmd);
  if (!max) return false;
  return date > new Date(max.getFullYear(), max.getMonth(), max.getDate());
}

/** Visible year rows before scroll (~2009–2020 when list starts near 2009). */
const YEAR_LIST_VISIBLE_ROWS = 12;

function YearPickerSelect({ years, value, onChange }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef(null);
  const selectedRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (e) => {
      if (!wrapRef.current?.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    selectedRef.current?.scrollIntoView({ block: 'nearest' });
  }, [menuOpen, value]);

  return (
    <div ref={wrapRef} className="date-picker__year-wrap">
      <button
        type="button"
        className="date-picker__select date-picker__select--year date-picker__year-btn"
        aria-label="Select year"
        aria-expanded={menuOpen}
        aria-haspopup="listbox"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setMenuOpen((open) => !open)}
      >
        {value}
      </button>
      {menuOpen && (
        <ul
          className="date-picker__year-list"
          role="listbox"
          aria-label="Year"
          style={{ maxHeight: `calc(1.375rem * ${YEAR_LIST_VISIBLE_ROWS})` }}
        >
          {years.map((year) => (
            <li key={year} role="presentation">
              <button
                type="button"
                ref={year === value ? selectedRef : undefined}
                role="option"
                aria-selected={year === value}
                className={[
                  'date-picker__year-option',
                  year === value ? 'date-picker__year-option--selected' : '',
                ].filter(Boolean).join(' ')}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => {
                  onChange(year);
                  setMenuOpen(false);
                }}
              >
                {year}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const DateInput = forwardRef(function DateInput({
  label,
  id,
  value = '',
  onChange,
  placeholder = 'DD/MM/YYYY',
  disabled = false,
  error,
  required = false,
  className = '',
  min,
  max,
  withTime = false,
  showCalendarButton = true,
  'aria-label': ariaLabel,
}, ref) {
  const autoId = useId();
  const inputId =
    id || (typeof label === 'string' ? label.toLowerCase().replace(/\s/g, '-') : autoId);
  const errorId = `${inputId}-error`;

  const dateValue = withTime ? parseDatetimeLocal(value).date : value;
  const timeValue = withTime ? parseDatetimeLocal(value).time : '';
  const selected = parseYmd(dateValue);
  const today = useMemo(() => new Date(), []);
  const initialView = selected || today;
  const resolvedPlaceholder = withTime ? 'DD/MM/YYYY HH:mm' : placeholder;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialView.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialView.getMonth());
  const [popoverStyle, setPopoverStyle] = useState(null);
  const [textValue, setTextValue] = useState(() => {
    if (!value) return '';
    return withTime ? formatDatetimeDisplay(value) : formatDisplay(value);
  });
  const [pickerHour, setPickerHour] = useState(() => {
    const t = withTime ? parseDatetimeLocal(value).time : '';
    return t ? Number(t.split(':')[0]) : today.getHours();
  });
  const [pickerMinute, setPickerMinute] = useState(() => {
    const t = withTime ? parseDatetimeLocal(value).time : '';
    return t ? Number(t.split(':')[1]) : today.getMinutes();
  });

  const wrapRef = useRef(null);
  const popoverRef = useRef(null);
  const inputRef = useRef(null);
  const isTypingRef = useRef(false);
  const skipBlurCommitRef = useRef(false);

  const days = useMemo(
    () => buildCalendarDays(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const yearOptions = useMemo(() => {
    const current = today.getFullYear();
    const minYear = min ? (parseYmd(min)?.getFullYear() ?? current - 80) : current - 80;
    const maxYear = max ? (parseYmd(max)?.getFullYear() ?? current + 10) : current + 10;
    const from = Math.min(minYear, maxYear);
    const to = Math.max(minYear, maxYear);
    const years = [];
    for (let y = from; y <= to; y += 1) {
      years.push(y);
    }
    return years;
  }, [min, max, today]);

  useEffect(() => {
    if (!isTypingRef.current) {
      if (!value) {
        setTextValue('');
        return;
      }
      setTextValue(withTime ? formatDatetimeDisplay(value) : formatDisplay(value));
      if (withTime) {
        const { time } = parseDatetimeLocal(value);
        if (time) {
          const [h, m] = time.split(':').map(Number);
          setPickerHour(h);
          setPickerMinute(m);
        }
      }
    }
  }, [value, withTime]);

  const updatePopoverPosition = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const popoverHeight = withTime ? 390 : 255;
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const openUp = spaceBelow < popoverHeight && rect.top > spaceBelow;

    setPopoverStyle({
      position: 'fixed',
      left: rect.left,
      width: 248,
      zIndex: 'var(--dropdown-z-index)',
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  }, [withTime]);

  useEffect(() => {
    if (!open) {
      setPopoverStyle(null);
      return undefined;
    }
    updatePopoverPosition();
    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);
    return () => {
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, true);
    };
  }, [open, updatePopoverPosition]);

  useEffect(() => {
    if (!open) return;
    const date = parseYmd(dateValue);
    if (!date) return;
    setViewYear(date.getFullYear());
    setViewMonth(date.getMonth());
  }, [open, dateValue]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      const inField = wrapRef.current?.contains(e.target);
      const inPopover = popoverRef.current?.contains(e.target);
      if (!inField && !inPopover) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const emitChange = useCallback(
    (next) => {
      onChange?.({ target: { value: next } });
    },
    [onChange],
  );

  const emitDatetime = useCallback(
    (date, time) => {
      const next = toDatetimeLocal(date, time);
      emitChange(next);
      setTextValue(next ? formatDatetimeDisplay(next) : '');
    },
    [emitChange],
  );

  const pickDate = useCallback(
    (date) => {
      if (isBeforeDay(date, min) || isAfterDay(date, max)) return;
      const ymd = toYmd(date);
      skipBlurCommitRef.current = true;
      isTypingRef.current = false;
      if (withTime) {
        const clamped = clampClock(ymd, pickerHour, pickerMinute, min, max);
        if (clamped.hour !== pickerHour) setPickerHour(clamped.hour);
        if (clamped.minute !== pickerMinute) setPickerMinute(clamped.minute);
        emitDatetime(ymd, `${pad2(clamped.hour)}:${pad2(clamped.minute)}`);
        return;
      }
      emitChange(ymd);
      setTextValue(formatDisplay(ymd));
      setOpen(false);
    },
    [emitChange, emitDatetime, min, max, pickerHour, pickerMinute, withTime],
  );

  const applyPickerTime = useCallback(
    (hour, minute) => {
      const date = dateValue || toYmd(today);
      const clamped = clampClock(date, hour, minute, min, max);
      if (clamped.hour !== hour) setPickerHour(clamped.hour);
      if (clamped.minute !== minute) setPickerMinute(clamped.minute);
      emitDatetime(date, `${pad2(clamped.hour)}:${pad2(clamped.minute)}`);
      isTypingRef.current = false;
    },
    [dateValue, emitDatetime, max, min, today],
  );

  const commitText = useCallback(() => {
    isTypingRef.current = false;
    const raw = textValue.trim();
    if (!raw) {
      if (value) emitChange('');
      setTextValue('');
      return;
    }
    if (withTime) {
      const parsed = parseTypedDatetime(raw);
      if (parsed === null) {
        setTextValue(value ? formatDatetimeDisplay(value) : '');
        return;
      }
      if (!parsed.date) {
        emitChange('');
        setTextValue('');
        return;
      }
      const date = parseYmd(parsed.date);
      if (!date || isBeforeDay(date, min) || isAfterDay(date, max)) {
        setTextValue(value ? formatDatetimeDisplay(value) : '');
        return;
      }
      const hm = parsed.time || timeValue || currentTimeHm();
      emitDatetime(parsed.date, hm);
      setTextValue(formatDatetimeDisplay(toDatetimeLocal(parsed.date, hm)));
      return;
    }

    const parsed = parseTypedDate(raw);
    if (parsed === null) {
      setTextValue(value ? formatDisplay(value) : '');
      return;
    }
    if (!parsed) {
      emitChange('');
      setTextValue('');
      return;
    }
    const date = parseYmd(parsed);
    if (!date || isBeforeDay(date, min) || isAfterDay(date, max)) {
      setTextValue(value ? formatDisplay(value) : '');
      return;
    }
    emitChange(parsed);
    setTextValue(formatDisplay(parsed));
  }, [textValue, value, emitChange, emitDatetime, min, max, withTime, timeValue]);

  const handleTextChange = (e) => {
    isTypingRef.current = true;
    const masked = withTime
      ? maskDatetimeInput(e.target.value)
      : maskDateInput(e.target.value);
    setTextValue(masked);

    if (withTime) return;
    const digits = masked.replace(/\D/g, '');
    if (digits.length !== 8) return;
    const parsed = parseTypedDate(masked);
    if (!parsed) return;
    const date = parseYmd(parsed);
    if (!date || isBeforeDay(date, min) || isAfterDay(date, max)) return;
    emitChange(parsed);
  };

  const handleTextFocus = () => {
    isTypingRef.current = true;
  };

  const handleTextBlur = () => {
    window.setTimeout(() => {
      if (skipBlurCommitRef.current) {
        skipBlurCommitRef.current = false;
        return;
      }
      const active = document.activeElement;
      if (wrapRef.current?.contains(active) || popoverRef.current?.contains(active)) {
        return;
      }
      commitText();
    }, 0);
  };

  const handleTextKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitText();
      setOpen(false);
      inputRef.current?.blur();
    } else if (e.key === 'Escape') {
      isTypingRef.current = false;
      setTextValue(value ? (withTime ? formatDatetimeDisplay(value) : formatDisplay(value)) : '');
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const openCalendar = useCallback(() => {
    if (disabled) return;
    setOpen(true);
    inputRef.current?.focus();
  }, [disabled]);

  const toggleCalendar = () => {
    if (disabled) return;
    setOpen((o) => !o);
    inputRef.current?.focus();
  };

  useImperativeHandle(ref, () => ({ openCalendar }), [openCalendar]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    const ymd = toYmd(today);
    if (!isBeforeDay(today, min) && !isAfterDay(today, max)) {
      skipBlurCommitRef.current = true;
      isTypingRef.current = false;
      if (withTime) {
        const hm = currentTimeHm();
        const [h, m] = hm.split(':').map(Number);
        setPickerHour(h);
        setPickerMinute(m);
        emitDatetime(ymd, hm);
      } else {
        emitChange(ymd);
        setTextValue(formatDisplay(ymd));
      }
      setOpen(false);
    }
  };

  const handleClear = () => {
    skipBlurCommitRef.current = true;
    isTypingRef.current = false;
    emitChange('');
    setTextValue('');
    setOpen(false);
  };

  const stepTime = (part, delta) => {
    const hour = part === 'hour' ? (pickerHour + delta + 24) % 24 : pickerHour;
    const minute = part === 'minute' ? (pickerMinute + delta + 60) % 60 : pickerMinute;
    setPickerHour(hour);
    setPickerMinute(minute);
    applyPickerTime(hour, minute);
  };

  return (
    <div className={`field date-input${showCalendarButton ? '' : ' date-input--no-calendar-button'} ${className}`}>
      {label && (
        <label htmlFor={inputId} className="field__label">
          {label}
        </label>
      )}
      <div
        ref={wrapRef}
        className={`date-input__wrap${dateValue ? ' date-input__wrap--filled' : ''}${error ? ' date-input__wrap--error' : ''}`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          className="date-input__text"
          value={textValue}
          onChange={handleTextChange}
          onFocus={handleTextFocus}
          onBlur={handleTextBlur}
          onKeyDown={handleTextKeyDown}
          placeholder={resolvedPlaceholder}
          disabled={disabled}
          required={required}
          aria-required={required || undefined}
          autoComplete="off"
          inputMode="numeric"
          maxLength={withTime ? 16 : 10}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          aria-label={ariaLabel || (typeof label === 'string' ? label : undefined)}
        />
        {showCalendarButton ? (
          <button
            type="button"
            className="date-input__calendar-btn"
            disabled={disabled}
            aria-label="Open calendar"
            aria-expanded={open}
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleCalendar}
          >
            <CalendarDays size={16} aria-hidden />
          </button>
        ) : null}
      </div>

      {open && !disabled && popoverStyle && createPortal(
        <div
          ref={popoverRef}
          className={`date-picker${withTime ? ' date-picker--with-time' : ''}`}
          role="dialog"
          aria-label={withTime ? 'Choose date and time' : 'Choose date'}
          style={popoverStyle}
        >
          <div className="date-picker__head">
            <button
              type="button"
              className="date-picker__nav"
              onMouseDown={(e) => e.preventDefault()}
              onClick={goPrevMonth}
              aria-label="Previous month"
            >
              <ChevronLeft size={15} />
            </button>
            <div className="date-picker__selects">
              <select
                className="date-picker__select"
                value={viewMonth}
                aria-label="Select month"
                onMouseDown={(e) => e.stopPropagation()}
                onChange={(e) => setViewMonth(Number(e.target.value))}
              >
                {MONTHS.map((name, index) => (
                  <option key={name} value={index}>
                    {name}
                  </option>
                ))}
              </select>
              <YearPickerSelect
                years={yearOptions}
                value={viewYear}
                onChange={setViewYear}
              />
            </div>
            <button
              type="button"
              className="date-picker__nav"
              onMouseDown={(e) => e.preventDefault()}
              onClick={goNextMonth}
              aria-label="Next month"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="date-picker__weekdays">
            {WEEKDAYS.map((day) => (
              <span key={day} className="date-picker__weekday">
                {day}
              </span>
            ))}
          </div>

          <div className="date-picker__grid">
            {days.map(({ date, outside }) => {
              const ymd = toYmd(date);
              const isSelected = isSameDay(date, selected);
              const isToday = isSameDay(date, today);
              const isDisabled = isBeforeDay(date, min) || isAfterDay(date, max);
              return (
                <button
                  key={`${ymd}-${outside ? 'o' : 'i'}`}
                  type="button"
                  className={[
                    'date-picker__day',
                    outside ? 'date-picker__day--outside' : '',
                    isSelected ? 'date-picker__day--selected' : '',
                    isToday ? 'date-picker__day--today' : '',
                  ].filter(Boolean).join(' ')}
                  disabled={isDisabled}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickDate(date)}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          {withTime && (
            <div className="date-picker__time">
              <div className="date-picker__time-field">
                <span className="date-picker__time-label">Hour</span>
                <div className="date-picker__time-stepper">
                  <button
                    type="button"
                    className="date-picker__time-btn"
                    aria-label="Next hour"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => stepTime('hour', 1)}
                  >
                    <ChevronUp size={14} aria-hidden />
                  </button>
                  <span className="date-picker__time-value">{pad2(pickerHour)}</span>
                  <button
                    type="button"
                    className="date-picker__time-btn"
                    aria-label="Previous hour"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => stepTime('hour', -1)}
                  >
                    <ChevronDown size={14} aria-hidden />
                  </button>
                </div>
              </div>
              <span className="date-picker__time-sep" aria-hidden>:</span>
              <div className="date-picker__time-field">
                <span className="date-picker__time-label">Minute</span>
                <div className="date-picker__time-stepper">
                  <button
                    type="button"
                    className="date-picker__time-btn"
                    aria-label="Next minute"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => stepTime('minute', 1)}
                  >
                    <ChevronUp size={14} aria-hidden />
                  </button>
                  <span className="date-picker__time-value">{pad2(pickerMinute)}</span>
                  <button
                    type="button"
                    className="date-picker__time-btn"
                    aria-label="Previous minute"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => stepTime('minute', -1)}
                  >
                    <ChevronDown size={14} aria-hidden />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="date-picker__footer">
            <button
              type="button"
              className="date-picker__action"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClear}
            >
              Clear
            </button>
            {withTime ? (
              <button
                type="button"
                className="date-picker__action date-picker__action--primary"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setOpen(false)}
              >
                Done
              </button>
            ) : (
              <button
                type="button"
                className="date-picker__action date-picker__action--primary"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleToday}
              >
                Today
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}

      {error && (
        <span id={errorId} className="field__error">
          {error}
        </span>
      )}
    </div>
  );
});

export default DateInput;
