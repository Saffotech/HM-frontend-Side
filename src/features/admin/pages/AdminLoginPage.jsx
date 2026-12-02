import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Lock, Mail, Shield, ShieldCheck } from 'lucide-react';
import PasswordRevealButton from '@/shared/components/PasswordRevealButton';
import { ROUTES, ROLES } from '@/shared/constants';
import { BrandLogo, BrandName } from '@/shared/components/common';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { isSupersededSessionError } from '@/components/security/httpSessionPolicy';
import { trimCredentials, hasCredentials, normalizeEmailInput } from '@/shared/utils/credentials';
import { toast } from '@/shared/utils/toast';
import '@/features/admin/styles/admin-login.css';
import { formatPersonName } from '@/shared/utils/formatPersonName';

/* Legacy identifier preserved: SuperAdminLoginPage. Active name: AdminLoginPage. */
export default function AdminLoginPage() {
  const { login, logout, error, isAuthenticated, user, authReady } = useAuthStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!authReady || !isAuthenticated || !user) return;
    if (user.role === ROLES.SUPER_ADMIN) {
      navigate(ROUTES.SUPER_ADMIN_DASHBOARD, { replace: true });
      return;
    }
    navigate(ROUTES.LOGIN, { replace: true });
  }, [authReady, isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const trimmed = trimCredentials({ email, password });
    if (!hasCredentials(trimmed)) {
      setFormError('Please enter your email and password');
      return;
    }

    setSubmitting(true);
    try {
      const me = await login(trimmed);

      if (me.role !== ROLES.SUPER_ADMIN) {
        logout();
        const blocked = 'This portal is for administrator accounts only.';
        setFormError(blocked);
        toast.error(blocked);
        return;
      }

      toast.success(`Welcome, ${formatPersonName(me.full_name)}`);
      navigate(ROUTES.SUPER_ADMIN_DASHBOARD, { replace: true });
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

  const displayError = formError || error;

  return (
    <div className="admin-login-page super-admin-login-page">
      <div className="admin-login-page__frame">
        <aside className="admin-login-page__hero" aria-label="SaffoCare admin portal">
          <Link to={ROUTES.HOME} className="admin-login-page__back">
            <ArrowLeft size={16} aria-hidden />
            Back
          </Link>

          <div className="admin-login-page__hero-body">
            <BrandLogo size={48} />
            <h1 className="admin-login-page__hero-title">
              <BrandName variant="on-dark" /> Admin
            </h1>
            <p className="admin-login-page__hero-lead">
              Owner console for roles, staff, settings, and hospital-wide configuration.
            </p>
          </div>

          <div className="admin-login-page__hero-foot">
            <span>
              <ShieldCheck size={14} aria-hidden />
              Secure staff login
            </span>
            <span>
              <Shield size={14} aria-hidden />
              Role & permission management
            </span>
          </div>
        </aside>

        <section className="admin-login-page__form-panel" aria-labelledby="super-admin-sign-in-title">
          <Link to={ROUTES.HOME} className="admin-login-page__back admin-login-page__back--mobile">
            <ArrowLeft size={16} aria-hidden />
            Back
          </Link>

          <div className="admin-login-page__form-panel-inner">
            <header className="admin-login-page__form-head">
              <h2 id="super-admin-sign-in-title">Admin sign in</h2>
              <p>Sign in with your administrator account registered in the hospital system.</p>
            </header>

            <form className="admin-login-page__form" onSubmit={handleSubmit}>
              <div className="admin-login-page__field">
                <label htmlFor="super-admin-email">Work email</label>
                <div className="admin-login-page__input">
                  <Mail size={18} aria-hidden />
                  <input
                    id="super-admin-email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(normalizeEmailInput(e.target.value))}
                    placeholder="Enter email address"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                  />
                </div>
              </div>

              <div className="admin-login-page__field">
                <label htmlFor="super-admin-password">Password</label>
                <div className="admin-login-page__input">
                  <Lock size={18} aria-hidden />
                  <input
                    id="super-admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                  <PasswordRevealButton
                    visible={showPassword}
                    onToggle={() => setShowPassword((current) => !current)}
                  />
                </div>
              </div>

              {displayError ? (
                <p className="admin-login-page__error" role="alert">
                  {displayError}
                </p>
              ) : null}

              <button
                type="submit"
                className="admin-login-page__submit"
                disabled={submitting}
              >
                {submitting ? 'Signing in…' : 'Sign in to Admin'}
                <ArrowRight size={18} aria-hidden />
              </button>
            </form>

            <p className="admin-login-page__hint">
              Other staff? <Link to={ROUTES.LOGIN}>Staff login →</Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
