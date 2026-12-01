import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo, BrandName } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { isSupersededSessionError } from '@/components/security/httpSessionPolicy';
import { getAppEntryForUser } from '@/shared/utils/authRedirect';
import { useUniversalSignIn } from '@/shared/auth/useUniversalSignIn';
import { confirmForgotPassword, forgotPassword, verifyForgotPassword } from '@/shared/api/auth';
import {
  confirmPasswordError,
  confirmRecoveryError,
  forgotPasswordFailure,
  maskEmail,
  normalizeOtp,
  OTP_LENGTH,
  otpVerifyError,
  passwordLengthError,
  GENERIC_FORGOT_MESSAGE,
} from '@/shared/auth/passwordReset';
import { trimCredentials, hasCredentials, normalizeEmailInput } from '@/shared/utils/credentials';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { toast } from '@/shared/utils/toast';
import {
  clearPasswordChangedNotice,
  readPasswordChangedNotice,
} from '@/shared/auth/passwordChangedNotice';
import './LoginPage.design.css';

const HERO_IMAGE = '/images/hospital-login.png';

const SLIDES = [
  {
    icon: Activity,
    title: 'Real-time patient monitoring',
    body: 'Vitals, lab results and care notes in one secure, unified record.',
  },
  {
    icon: CalendarCheck,
    title: 'Appointments without the wait',
    body: 'Book, reschedule and check in for visits from any device.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy you can trust',
    body: 'End-to-end encrypted and built to meet healthcare compliance standards.',
  },
];

const COPY = {
  signin: {
    title: 'Welcome back',
    subtitle: 'Sign in with your work email to open your SaffoCare portal.',
    cta: 'Sign in',
  },
  forgot: {
    title: 'Reset your password',
    subtitle: "Enter your email and we'll send a verification code.",
    cta: 'Send verification code',
  },
  otp: {
    title: 'Verify your email',
    subtitle: GENERIC_FORGOT_MESSAGE,
    cta: 'Verify code',
  },
  password: {
    title: 'Create new password',
    subtitle: 'Use 8 to 72 characters.',
    cta: 'Update password',
  },
};

const MODE_ORDER = { signin: 0, forgot: 1, otp: 2, password: 3 };
const RECOVERY_MODES = new Set(['forgot', 'otp', 'password']);

function isValidEmail(value) {
  return /^\S+@\S+\.\S+$/.test(value);
}

function OtpBoxes({ id, value, onChange, disabled, error }) {
  const refs = useRef([]);
  const digits = Array.from({ length: OTP_LENGTH }, (_, index) => value[index] || '');

  function commit(nextDigits, focusIndex) {
    onChange(normalizeOtp(nextDigits.join('')));
    if (focusIndex != null) {
      window.requestAnimationFrame(() => refs.current[focusIndex]?.focus());
    }
  }

  function onPaste(event) {
    const pasted = normalizeOtp(event.clipboardData?.getData('text') || '');
    if (!pasted) return;
    event.preventDefault();
    const next = Array.from({ length: OTP_LENGTH }, (_, index) => pasted[index] || '');
    commit(next, Math.min(pasted.length, OTP_LENGTH - 1));
  }

  function onKeyDown(index, event) {
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      refs.current[index - 1]?.focus();
      return;
    }
    if (event.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      event.preventDefault();
      refs.current[index + 1]?.focus();
      return;
    }
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault();
      const next = [...digits];
      next[index - 1] = '';
      commit(next, index - 1);
    }
  }

  function onDigit(index, event) {
    const raw = event.target.value.replace(/\D/g, '');
    if (!raw) {
      const next = [...digits];
      next[index] = '';
      commit(next, index);
      return;
    }
    const next = [...digits];
    raw.slice(0, OTP_LENGTH - index).split('').forEach((char, offset) => {
      next[index + offset] = char;
    });
    commit(next, Math.min(index + raw.length, OTP_LENGTH - 1));
  }

  return (
    <div className="hlogin-field">
      <label id={`${id}-label`}>Verification code</label>
      <div
        className="hlogin-otp"
        role="group"
        aria-labelledby={`${id}-label`}
        onPaste={onPaste}
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(node) => {
              refs.current[index] = node;
            }}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
            aria-invalid={Boolean(error)}
            maxLength={1}
            value={digit}
            disabled={disabled}
            onChange={(event) => onDigit(index, event)}
            onKeyDown={(event) => onKeyDown(index, event)}
          />
        ))}
      </div>
      {error ? (
        <p id={`${id}-error`} className="hlogin-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function LoginField({
  id,
  label,
  icon: Icon,
  error,
  type = 'text',
  value,
  onChange,
  ...inputProps
}) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div className="hlogin-field">
      <label htmlFor={id}>{label}</label>
      <div className={`hlogin-input${isPassword ? ' hlogin-input--password' : ''}`}>
        <Icon size={16} aria-hidden />
        <input
          id={id}
          type={isPassword && visible ? 'text' : type}
          value={value}
          onChange={onChange}
          readOnly
          onFocus={(event) => {
            event.currentTarget.readOnly = false;
          }}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            className="hlogin-eye"
            onClick={() => setVisible((current) => !current)}
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} className="hlogin-field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default function LoginPage() {
  const { error, isAuthenticated, user, authReady } = useAuthStore();
  const { signIn, signOutEverywhere } = useUniversalSignIn();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(() => (location.state?.forgot ? 'forgot' : 'signin'));
  const [direction, setDirection] = useState('forward');
  const [email, setEmail] = useState(() => (
    location.state?.forgot ? normalizeEmailInput(location.state.email || '').trim() : ''
  ));
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hasVerificationToken, setHasVerificationToken] = useState(false);
  const [resendNote, setResendNote] = useState('');
  const [holdLogin, setHoldLogin] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgotBusy, setForgotBusy] = useState(false);
  const verificationTokenRef = useRef('');
  const recoveryLock = useRef(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [passwordNotice, setPasswordNotice] = useState(() => readPasswordChangedNotice());
  const passwordNoticeRef = useRef(null);

  const slide = SLIDES[slideIndex];
  const SlideIcon = slide.icon;
  const recovery = RECOVERY_MODES.has(mode);

  useEffect(() => () => {
    verificationTokenRef.current = '';
  }, []);

  function clearVerificationToken() {
    verificationTokenRef.current = '';
    setHasVerificationToken(false);
  }

  function clearRecoverySecrets() {
    clearVerificationToken();
    setOtp('');
    setNextPassword('');
    setConfirmPassword('');
    setResendNote('');
  }

  useEffect(() => {
    if (!passwordNotice) return undefined;
    passwordNoticeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') {
        clearPasswordChangedNotice();
        setPasswordNotice(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [passwordNotice]);

  function dismissPasswordNotice() {
    clearPasswordChangedNotice();
    setPasswordNotice(false);
  }

  useEffect(() => {
    if (!location.state?.forgot) return;
    const nextEmail = normalizeEmailInput(location.state.email || '').trim();
    setMode('forgot');
    if (nextEmail) setEmail(nextEmail);
  }, [location.state]);

  useEffect(() => {
    if (searchParams.get('switch') === '1') {
      signOutEverywhere();
      navigate(ROUTES.LOGIN, { replace: true });
    }
  }, [searchParams, signOutEverywhere, navigate]);

  useEffect(() => {
    if (!authReady || !isAuthenticated || !user) return;
    if (RECOVERY_MODES.has(mode) || holdLogin) return;
    navigate(getAppEntryForUser(user), { replace: true });
  }, [authReady, isAuthenticated, user, navigate, mode, holdLogin]);

  useEffect(() => {
    const id = setInterval(() => {
      setSlideIndex((current) => (current + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!submitting) return undefined;
    const safety = setTimeout(() => setSubmitting(false), 10000);
    return () => clearTimeout(safety);
  }, [submitting]);

  function goTo(next) {
    setDirection(MODE_ORDER[next] >= MODE_ORDER[mode] ? 'forward' : 'back');
    setFieldErrors({});
    setFormError('');
    setMode(next);
  }

  function leaveToSignIn() {
    clearRecoverySecrets();
    goTo('signin');
  }

  async function runRecovery(task) {
    if (recoveryLock.current) return;
    recoveryLock.current = true;
    setForgotBusy(true);
    setFormError('');
    try {
      await task();
    } finally {
      recoveryLock.current = false;
      setForgotBusy(false);
    }
  }

  async function requestCode(trimmedEmail, { advance }) {
    await runRecovery(async () => {
      try {
        await forgotPassword(trimmedEmail);
        setOtp('');
        setResendNote(advance ? '' : 'A new code has been sent.');
        if (advance) goTo('otp');
      } catch (err) {
        if (isSupersededSessionError(err)) return;
        const failure = forgotPasswordFailure(err);
        if (failure.concealAccount) {
          setOtp('');
          setResendNote('');
          if (advance) goTo('otp');
          return;
        }
        setFormError(failure.message);
      }
    });
  }

  async function verifyCode(trimmedEmail) {
    const code = normalizeOtp(otp);
    if (code.length !== OTP_LENGTH) return;
    await runRecovery(async () => {
      try {
        const body = await verifyForgotPassword(trimmedEmail, code);
        const token = typeof body?.verification_token === 'string' ? body.verification_token : '';
        if (!token) {
          setFormError('The code could not be verified. Request a new one.');
          return;
        }
        verificationTokenRef.current = token;
        setHasVerificationToken(true);
        setNextPassword('');
        setConfirmPassword('');
        goTo('password');
      } catch (err) {
        if (isSupersededSessionError(err)) return;
        setFormError(otpVerifyError(err));
      }
    });
  }

  async function saveNewPassword() {
    const lengthProblem = passwordLengthError(nextPassword);
    const confirmProblem = confirmPasswordError(nextPassword, confirmPassword);
    if (lengthProblem || confirmProblem) {
      setFieldErrors({
        nextPassword: lengthProblem,
        confirmPassword: confirmProblem,
      });
      return;
    }
    const token = verificationTokenRef.current;
    if (!token) {
      setFormError('Request a new code before choosing a password.');
      return;
    }
    await runRecovery(async () => {
      try {
        const body = await confirmForgotPassword({
          verificationToken: token,
          password: nextPassword,
          confirmPassword,
        });
        clearRecoverySecrets();
        setPassword('');
        setHoldLogin(true);
        goTo('signin');
        const message = typeof body?.message === 'string' && body.message.trim()
          ? body.message.trim()
          : 'Password updated. Sign in with the new password.';
        toast.success(message);
        setPasswordNotice(true);
      } catch (err) {
        if (isSupersededSessionError(err)) return;
        if (err?.status === 400) clearVerificationToken();
        const message = confirmRecoveryError(err);
        if (/do not match/i.test(message)) {
          setFieldErrors({ confirmPassword: message });
          return;
        }
        setFormError(message);
      }
    });
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const nextErrors = {};
    const trimmedEmail = normalizeEmailInput(email).trim();
    if (mode === 'signin' || mode === 'forgot') {
      if (!trimmedEmail) nextErrors.email = 'Email is required.';
      else if (!isValidEmail(trimmedEmail)) nextErrors.email = 'Enter a valid email address.';
    }
    if (mode === 'signin' && !password) nextErrors.password = 'Password is required.';
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (mode === 'forgot') {
      await requestCode(trimmedEmail, { advance: true });
      return;
    }
    if (mode === 'otp') {
      await verifyCode(trimmedEmail);
      return;
    }
    if (mode === 'password') {
      await saveNewPassword();
      return;
    }

    const trimmed = trimCredentials({ email: trimmedEmail, password });
    if (!hasCredentials(trimmed)) {
      setFormError('Please enter your email and password');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn(trimmed);
      clearPasswordChangedNotice();
      setPasswordNotice(false);
      const rawName = result.profile?.full_name || result.profile?.name || '';
      const name = rawName ? formatPersonName(rawName) : 'back';
      toast.success(`Welcome, ${name}`);
      navigate(result.destination, { replace: true });
    } catch (err) {
      if (isSupersededSessionError(err)) return;
      const message =
        err?.status === 401
          ? 'Invalid email or password'
          : err?.message || 'Unable to sign in. Please try again.';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = mode === 'signin' ? (formError || error) : formError;
  const copy = COPY[mode];
  const passwordReady = !passwordLengthError(nextPassword) && !confirmPasswordError(nextPassword, confirmPassword);
  const submitDisabled = submitting || forgotBusy
    || (mode === 'otp' && otp.length !== OTP_LENGTH)
    || (mode === 'password' && (!passwordReady || !hasVerificationToken));

  return (
    <main className="hlogin">
      {passwordNotice ? (
        <div className="hlogin-notice" role="presentation" onClick={dismissPasswordNotice}>
          <div
            className="hlogin-notice-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="hlogin-password-title"
            aria-describedby="hlogin-password-copy"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="hlogin-notice-icon" aria-hidden>
              <CheckCircle2 size={28} />
            </div>
            <h2 id="hlogin-password-title">Your password is changed</h2>
            <p id="hlogin-password-copy">Login with your new password.</p>
            <button
              ref={passwordNoticeRef}
              type="button"
              className="hlogin-notice-ok"
              onClick={dismissPasswordNotice}
            >
              OK
            </button>
          </div>
        </div>
      ) : null}
      <div className="hlogin-glow hlogin-glow--left" aria-hidden />
      <div className="hlogin-glow hlogin-glow--right" aria-hidden />

      <div className="hlogin-grid">
        <section className="hlogin-form-col">
          <Link to={ROUTES.HOME} className="hlogin-brand">
            <BrandLogo size={32} className="hlogin-brand-logo" />
            <BrandName className="hlogin-brand-name" />
          </Link>

          <div className="hlogin-form-wrap">
            <div
              key={mode}
              className={`hlogin-card hlogin-card--${direction}`}
            >
              <>
                  {recovery && (
                    <button type="button" className="hlogin-back" onClick={leaveToSignIn}>
                      <ArrowLeft size={16} aria-hidden />
                      Back to sign in
                    </button>
                  )}

                  <header>
                    {mode === 'signin' && (
                      <Link to={ROUTES.HOME} className="hlogin-home-back">
                        <ArrowLeft size={16} className="hlogin-home-back-arrow" aria-hidden />
                        Back
                      </Link>
                    )}
                    <h1 className="hlogin-title" id="staff-sign-in-title">
                      {copy.title}
                    </h1>
                    <p className="hlogin-subtitle">{copy.subtitle}</p>
                    {mode === 'otp' ? (
                      <p className="hlogin-hint">
                        Code sent to <strong>{maskEmail(email)}</strong>
                      </p>
                    ) : null}
                  </header>

                  {mode === 'signin' && isAuthenticated && user && !holdLogin && (
                    <div className="hlogin-session" role="status">
                      <p>
                        Signed in as <strong>{formatPersonName(user.full_name)}</strong>
                      </p>
                      <div className="hlogin-session-actions">
                        <button
                          type="button"
                          className="hlogin-outline"
                          onClick={() => navigate(getAppEntryForUser(user), { replace: true })}
                        >
                          Continue
                        </button>
                        <button
                          type="button"
                          className="hlogin-ghost"
                          onClick={() => navigate(`${ROUTES.LOGIN}?switch=1`, { replace: true })}
                        >
                          Switch user
                        </button>
                      </div>
                    </div>
                  )}

                  <form className="hlogin-form" onSubmit={handleSubmit} autoComplete="off" noValidate>
                    {(mode === 'signin' || mode === 'forgot') && (
                      <LoginField
                        id="staff-email"
                        label="Email address"
                        icon={Mail}
                        type="email"
                        placeholder={mode === 'forgot' ? 'Enter registered email address' : 'you@saffocare.com'}
                        value={email}
                        onChange={(event) => setEmail(normalizeEmailInput(event.target.value))}
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        error={fieldErrors.email}
                        disabled={forgotBusy}
                      />
                    )}

                    {mode === 'otp' && (
                      <>
                        <OtpBoxes
                          id="recovery-otp"
                          value={otp}
                          onChange={(next) => {
                            setOtp(next);
                            setFormError('');
                          }}
                          disabled={forgotBusy}
                          error=""
                        />
                        {resendNote ? <p className="hlogin-hint" role="status">{resendNote}</p> : null}
                        <div className="hlogin-recovery-actions">
                          <button
                            type="button"
                            className="hlogin-link"
                            disabled={forgotBusy}
                            onClick={() => {
                              clearVerificationToken();
                              setOtp('');
                              setResendNote('');
                              goTo('forgot');
                            }}
                          >
                            Use a different email
                          </button>
                          <button
                            type="button"
                            className="hlogin-link"
                            disabled={forgotBusy}
                            onClick={() => requestCode(normalizeEmailInput(email).trim(), { advance: false })}
                          >
                            Send a new code
                          </button>
                        </div>
                      </>
                    )}

                    {mode === 'password' && (
                      <>
                        <LoginField
                          id="recovery-password"
                          label="New password"
                          icon={Lock}
                          type="password"
                          placeholder="At least 8 characters"
                          value={nextPassword}
                          onChange={(event) => setNextPassword(event.target.value)}
                          autoComplete="new-password"
                          error={fieldErrors.nextPassword}
                          disabled={forgotBusy || !hasVerificationToken}
                        />
                        <LoginField
                          id="recovery-confirm"
                          label="Confirm password"
                          icon={Lock}
                          type="password"
                          placeholder="Re-enter password"
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                          autoComplete="new-password"
                          error={fieldErrors.confirmPassword}
                          disabled={forgotBusy || !hasVerificationToken}
                        />
                        {!hasVerificationToken ? (
                          <button
                            type="button"
                            className="hlogin-link"
                            onClick={() => {
                              clearRecoverySecrets();
                              goTo('forgot');
                            }}
                          >
                            Request a new code
                          </button>
                        ) : null}
                      </>
                    )}

                    {mode === 'signin' && (
                      <>
                        <LoginField
                          id="staff-password"
                          label="Password"
                          icon={Lock}
                          type="password"
                          placeholder="••••••••"
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          autoComplete="off"
                          error={fieldErrors.password}
                        />
                        <div className="hlogin-row">
                          <label className="hlogin-remember">
                            <input type="checkbox" name="remember" />
                            Remember me
                          </label>
                          <button type="button" className="hlogin-link" onClick={() => goTo('forgot')}>
                            Forgot password?
                          </button>
                        </div>
                      </>
                    )}

                    {displayError ? (
                      <p className="hlogin-error" role="alert">
                        {displayError}
                      </p>
                    ) : null}

                    <button type="submit" className="hlogin-submit" disabled={submitDisabled}>
                      {submitting || forgotBusy ? (
                        <>
                          <Loader2 size={16} className="hlogin-spin" aria-hidden />
                          Please wait…
                        </>
                      ) : (
                        <>
                          {copy.cta}
                          <ArrowRight size={16} className="hlogin-arrow" aria-hidden />
                        </>
                      )}
                    </button>
                  </form>

                  {mode === 'signin' && (
                    <p className="hlogin-trust">
                      <ShieldCheck size={16} aria-hidden />
                      Your health data is protected and never shared.
                    </p>
                  )}
                </>
            </div>
          </div>

          <footer className="hlogin-foot">
            <p>Copyright © 2026 Saffo Solution Technology. All rights reserved</p>
          </footer>
        </section>

        <aside className="hlogin-hero" aria-label="SaffoCare highlights">
          <img className="hlogin-hero-photo" src={HERO_IMAGE} alt="" />
          <div className="hlogin-hero-shade" aria-hidden />

          <div className="hlogin-hero-top">
            <div className="hlogin-live">
              <span className="hlogin-live-dot" aria-hidden>
                <span />
                <span />
              </span>
              Emergency line open 24/7
            </div>
          </div>

          <div className="hlogin-hero-body">
            <svg className="hlogin-ecg" viewBox="0 0 300 60" aria-hidden>
              <path
                d="M0 30 H90 L105 10 L120 50 L135 5 L150 55 L165 30 H300"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <div key={slideIndex} className="hlogin-slide">
              <div className="hlogin-slide-icon">
                <SlideIcon size={20} aria-hidden />
              </div>
              <h2>{slide.title}</h2>
              <p className="hlogin-hero-copy">{slide.body}</p>
            </div>

            <div className="hlogin-dots" role="tablist" aria-label="Highlights">
              {SLIDES.map((item, index) => (
                <button
                  key={item.title}
                  type="button"
                  role="tab"
                  aria-selected={index === slideIndex}
                  aria-label={item.title}
                  className={`hlogin-dot${index < slideIndex ? ' is-done' : ''}`}
                  onClick={() => setSlideIndex(index)}
                >
                  {index === slideIndex ? <span className="hlogin-dot-fill" /> : null}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
