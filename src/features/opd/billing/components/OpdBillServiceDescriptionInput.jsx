import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatOpdBillCurrency } from '@/features/opd/billing/utils/opdBillCurrency';
import { findMatchingOpdServices } from '@/features/opd/billing/utils/opdBillServiceCatalog';

export default function OpdBillServiceDescriptionInput({
  value,
  services = [],
  servicesLoading = false,
  servicesError = false,
  autoFocus = false,
  onChange,
  onSelectService,
  onAutoFocusHandled,
}) {
  const inputId = useId();
  const listboxId = `${inputId}-services`;
  const inputRef = useRef(null);
  const rootRef = useRef(null);
  const listboxRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dismissed, setDismissed] = useState(false);
  const [listboxPosition, setListboxPosition] = useState(null);
  const query = String(value ?? '').trim();
  const matches = useMemo(
    () => findMatchingOpdServices(services, query),
    [services, query],
  );
  const isOpen = Boolean(query) && !dismissed && (servicesLoading || servicesError || Boolean(services?.length));

  useEffect(() => {
    if (!autoFocus) return;
    inputRef.current?.focus();
    onAutoFocusHandled?.();
  }, [autoFocus, onAutoFocusHandled]);

  useLayoutEffect(() => {
    if (!isOpen || !inputRef.current) return undefined;

    const updatePosition = () => {
      const rect = inputRef.current?.getBoundingClientRect();
      if (!rect) return;
      setListboxPosition({ left: rect.left, top: rect.bottom + 4, width: rect.width });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, matches.length, servicesLoading, servicesError]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeOnOutsidePointer = (event) => {
      if (rootRef.current?.contains(event.target) || listboxRef.current?.contains(event.target)) return;
      setDismissed(true);
      setActiveIndex(-1);
    };

    document.addEventListener('mousedown', closeOnOutsidePointer);
    return () => document.removeEventListener('mousedown', closeOnOutsidePointer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    document.getElementById(`${listboxId}-option-${activeIndex}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, isOpen, listboxId]);

  const selectService = (service) => {
    onSelectService?.(service);
    setDismissed(true);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event) => {
    if (!isOpen) return;

    if (event.key === 'ArrowDown' && matches.length) {
      event.preventDefault();
      setActiveIndex((current) => (current < 0 ? 0 : (current + 1) % matches.length));
    } else if (event.key === 'ArrowUp' && matches.length) {
      event.preventDefault();
      setActiveIndex((current) => (current < 0 ? matches.length - 1 : (current - 1 + matches.length) % matches.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (activeIndex >= 0 && matches[activeIndex]) selectService(matches[activeIndex]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setDismissed(true);
      setActiveIndex(-1);
    }
  };

  let emptyMessage = '';
  if (servicesLoading) emptyMessage = 'Loading services…';
  else if (servicesError) emptyMessage = 'Could not load services. Enter a description manually.';
  else if (!matches.length) emptyMessage = 'No matching services. Enter a custom description.';

  return (
    <div className="opd-service-autocomplete" ref={rootRef}>
      <input
        ref={inputRef}
        id={inputId}
        className="field__input opd-service-autocomplete__input"
        type="text"
        aria-label="Service description"
        value={value}
        placeholder="Description"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-activedescendant={activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
        onChange={(event) => {
          setDismissed(false);
          setActiveIndex(-1);
          onChange(event.target.value);
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => setDismissed(true)}
      />

      {isOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={listboxRef}
              id={listboxId}
              className="opd-service-autocomplete__listbox"
              role="listbox"
              style={listboxPosition ? {
                left: `${listboxPosition.left}px`,
                top: `${listboxPosition.top}px`,
                width: `${listboxPosition.width}px`,
              } : undefined}
            >
              {matches.length ? matches.map((service, index) => (
                <button
                  key={`${service.name}-${index}`}
                  id={`${listboxId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  className={`opd-service-autocomplete__option${index === activeIndex ? ' is-active' : ''}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectService(service)}
                >
                  <span>{service.name}</span>
                  <strong>{formatOpdBillCurrency(service.price)}</strong>
                </button>
              )) : (
                <div className="opd-service-autocomplete__empty" role="status">
                  {emptyMessage}
                </div>
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
