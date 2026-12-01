import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, Info, KeyRound, Lock, Monitor, Shield, X } from 'lucide-react';
import { changePassword } from '@/shared/api/auth';
import {
  INCORRECT_CURRENT_PASSWORD,
  changePasswordFieldErrors,
  changePasswordRequirements,
} from '@/shared/auth/changePassword';
import { markPasswordChangedNotice } from '@/shared/auth/passwordChangedNotice';
import { isSupersededSessionError } from '@/components/security/httpSessionPolicy';
import { ROUTES } from '@/shared/constants';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { toast } from '@/shared/utils/toast';
import Button from '@/shared/components/common/Button';
import './ChangePasswordSection.css';

const BLANK = { current: '', next: '', confirm: '' };

function PasswordField({ id, label, placeholder, value, onChange, onBlur, error, autoComplete, disabled }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="hcp-field">
      <label htmlFor={id}>
        {label}
        <span className="hcp-required" aria-hidden="true"> *</span>
      </label>
      <div className={`hcp-input${error ? ' is-invalid' : ''}`}>
        <Lock size={16} className="hcp-prefix" aria-hidden />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          placeholder={placeholder}
          onChange={onChange}
          onBlur={onBlur}
          disabled={disabled}
          autoComplete={autoComplete}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button
          type="button"
          className="hcp-eye"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          disabled={disabled}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} className="hcp-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default function ChangePasswordSection() {
  const navigate = useNavigate();
  const { logout } = useAuthStore();
  const [values, setValues] = useState(BLANK);
  const [touched, setTouched] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const busyRef = useRef(false);

  const errors = changePasswordFieldErrors(values);
  const requirements = changePasswordRequirements(values.current, values.next, values.confirm);

  function update(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
    setFormError('');
  }

  function clearForm() {
    setValues(BLANK);
    setTouched({});
    setFormError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busyRef.current) return;
    setTouched({ current: true, next: true, confirm: true });
    setFormError('');
    if (Object.keys(errors).length > 0) return;

    busyRef.current = true;
    setSubmitting(true);
    try {
      const body = await changePassword({
        currentPassword: values.current,
        newPassword: values.next,
      });
      const message = typeof body?.message === 'string' && body.message.trim()
        ? body.message.trim()
        : 'Password updated. Sign in again.';
      setValues(BLANK);
      setTouched({});
      markPasswordChangedNotice();
      toast.success(message);
      logout({ notifyServer: false });
      navigate(ROUTES.LOGIN, { replace: true });
    } catch (err) {
      if (isSupersededSessionError(err)) return;
      const text = err?.message || 'Unable to change your password. Please try again.';
      if (err?.status === 401 && INCORRECT_CURRENT_PASSWORD.test(`${err.detail || ''} ${err.message || ''}`)) {
        setFormError(text);
        toast.error(text);
        return;
      }
      if (err?.status === 401) {
        toast.error(text);
        logout({ notifyServer: false });
        navigate(ROUTES.LOGIN, { replace: true });
        return;
      }
      setFormError(text);
      toast.error(text);
    } finally {
      busyRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section className="hcp" aria-labelledby="hcp-title" role="tabpanel">
      <div className="hcp-grid">
        <form className="hcp-card hcp-form" onSubmit={handleSubmit} autoComplete="off" noValidate>
          <header className="hcp-card-head">
            <span className="hcp-badge" aria-hidden>
              <Lock size={18} />
            </span>
            <div>
              <h2 id="hcp-title">Change Password</h2>
            </div>
          </header>

          <PasswordField
            id="hcp-current"
            label="Current Password"
            placeholder="Enter current password"
            value={values.current}
            onChange={(event) => update('current', event.target.value)}
            onBlur={() => setTouched((current) => ({ ...current, current: true }))}
            error={touched.current ? errors.current : ''}
            autoComplete="current-password"
            disabled={submitting}
          />
          <PasswordField
            id="hcp-next"
            label="New Password"
            placeholder="Enter new password"
            value={values.next}
            onChange={(event) => update('next', event.target.value)}
            onBlur={() => setTouched((current) => ({ ...current, next: true }))}
            error={touched.next ? errors.next : ''}
            autoComplete="new-password"
            disabled={submitting}
          />
          <PasswordField
            id="hcp-confirm"
            label="Confirm New Password"
            placeholder="Confirm new password"
            value={values.confirm}
            onChange={(event) => update('confirm', event.target.value)}
            onBlur={() => setTouched((current) => ({ ...current, confirm: true }))}
            error={touched.confirm ? errors.confirm : ''}
            autoComplete="new-password"
            disabled={submitting}
          />

          <p className="hcp-note">
            <Info size={16} aria-hidden />
            <span>After changing your password, you will be signed out from this device and need to log in again.</span>
          </p>
          {formError ? (
            <p className="hcp-form-error" role="alert">
              {formError}
            </p>
          ) : null}
          <div className="hcp-actions">
            <Button type="submit" loading={submitting} disabled={submitting} leftIcon={KeyRound}>
              {submitting ? 'Updating…' : 'Update Password'}
            </Button>
            <Button type="button" variant="outline" onClick={clearForm} disabled={submitting} leftIcon={X}>
              Cancel
            </Button>
          </div>
        </form>

        <aside className="hcp-side">
          <section className="hcp-card" aria-labelledby="hcp-reqs-title">
            <header className="hcp-card-head">
              <span className="hcp-badge" aria-hidden>
                <Shield size={18} />
              </span>
              <h2 id="hcp-reqs-title">Password Requirements</h2>
            </header>
            <ul className="hcp-reqs">
              {requirements.map((item) => (
                <li key={item.label} className={item.met ? 'is-met' : ''}>
                  <Check size={16} aria-hidden />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="hcp-card" aria-labelledby="hcp-info-title">
            <header className="hcp-card-head">
              <span className="hcp-badge" aria-hidden>
                <Shield size={18} />
              </span>
              <h2 id="hcp-info-title">Security Information</h2>
            </header>
            <dl className="hcp-info">
              <div className="hcp-info-row">
                <dt>
                  <KeyRound size={16} aria-hidden />
                  Last Password Update
                </dt>
                <dd>Not recorded</dd>
              </div>
              <div className="hcp-info-row">
                <dt>
                  <Monitor size={16} aria-hidden />
                  Active Sessions
                </dt>
                <dd>
                  <span className="hcp-pill">This device</span>
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </section>
  );
}
