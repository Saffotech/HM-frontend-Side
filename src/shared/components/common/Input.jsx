import { useId, useState } from 'react';
import DateInput from './DateInput';
import PasswordRevealButton from '@/shared/components/PasswordRevealButton';
import './Input.css';

export default function Input({
  label,
  id,
  type = 'text',
  value,
  onChange,
  placeholder,
  required = false,
  disabled = false,
  error,
  className = '',
  min,
  max,
  step,
  maxLength,
  inputMode,
  autoComplete,
  readOnly = false,
}) {
  const autoId = useId();
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';

  if (type === 'date') {
    return (
      <DateInput
        label={label}
        id={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        error={error}
        className={className}
        min={min}
        max={max}
    />
  );
  }

  const inputId =
    id ||
    (typeof label === 'string' ? label.toLowerCase().replace(/\s/g, '-') : autoId);
  const errorId = `${inputId}-error`;
  const control = (
    <input
      id={inputId}
      type={isPassword && showPassword ? 'text' : type}
      className={`field__input${error ? ' field__input--error' : ''}`}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      readOnly={readOnly}
      min={min}
      max={max}
      step={step}
      maxLength={maxLength}
      inputMode={inputMode}
      autoComplete={autoComplete}
      aria-invalid={!!error}
      aria-describedby={error ? errorId : undefined}
    />
  );

  return (
    <div className={`field ${className}`}>
      {label && (
        <label htmlFor={inputId} className="field__label">
          {label}
        </label>
      )}
      {isPassword ? (
        <div className="field__password">
          {control}
          <PasswordRevealButton
            visible={showPassword}
            onToggle={() => setShowPassword((current) => !current)}
            disabled={disabled}
          />
        </div>
      ) : (
        control
      )}
      {error && (
        <span id={errorId} className="field__error">
          {error}
        </span>
      )}
    </div>
  );
}
