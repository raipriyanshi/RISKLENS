import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  ShieldCheck,
  AlertTriangle,
  Info,
  Loader2,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';

export function AuthPage({ initialMode = 'login', backendOnline }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register, loginDemoUser } = useAuth();

  const [mode, setMode] = useState(
    location.pathname === '/signup' ? 'signup' : initialMode
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMessage, setForgotMessage] = useState('');

  useEffect(() => {
    setMode(location.pathname === '/signup' ? 'signup' : 'login');
    setFieldErrors({});
    setSubmitError('');
  }, [location.pathname]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setFieldErrors({});
    setSubmitError('');
    navigate(nextMode === 'signup' ? '/signup' : '/login', { replace: true });
  }

  function validate() {
    const errs = {};
    if (mode === 'signup' && fullName.trim().length < 2) {
      errs.fullName = 'Please enter your full name (at least 2 characters).';
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim()) {
      errs.email = 'Email address is required.';
    } else if (!emailPattern.test(email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errs.password = 'Password is required.';
    } else if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    }
    if (mode === 'signup' && password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;

    setLoading(true);
    try {
      if (mode === 'signup') {
        await register({
          fullName,
          email,
          password,
          remember: rememberMe,
          backendOnline,
        });
      } else {
        await login({
          email,
          password,
          remember: rememberMe,
          backendOnline,
        });
      }
      navigate('/');
    } catch (err) {
      setSubmitError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleForgotSubmit(e) {
    e.preventDefault();
    if (!forgotEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim())) {
      setForgotMessage('Enter a valid email address.');
      return;
    }
    setForgotMessage(
      `Password reset instructions are not dispatched automatically in this prototype. Contact your administrator or create a new account for ${forgotEmail.trim()}.`
    );
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ display: 'inline-flex', marginBottom: 8 }}>
            <Logo size={32} />
          </div>
          <h1 style={{ fontSize: '1.35rem', marginBottom: 4 }}>
            {mode === 'signup' ? 'Create Your Account' : 'Welcome Back'}
          </h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--color-secondary)' }}>
            Screen Suspicious Content. Browse Safer.
          </p>
        </div>

        {/* Mode Toggle Tabs */}
        <div
          className="modality-tabs"
          style={{ width: '100%', display: 'flex', marginBottom: 18 }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`modality-tab ${mode === 'login' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => switchMode('login')}
          >
            Log In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`modality-tab ${mode === 'signup' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => switchMode('signup')}
          >
            Sign Up
          </button>
        </div>

        {!backendOnline && (
          <div className="alert alert-info" style={{ marginBottom: 16, fontSize: '0.82rem' }}>
            <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Demo Session Mode:</strong> FastAPI backend is offline, so signing in or
              registering creates a local browser demo session only.
            </div>
          </div>
        )}

        {submitError && (
          <div className="alert alert-danger" style={{ marginBottom: 16 }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'signup' && (
            <div className="form-group">
              <label htmlFor="auth-fullname" className="form-label">
                Full Name
              </label>
              <div className="input-with-icon">
                <input
                  id="auth-fullname"
                  type="text"
                  className={`form-input ${fieldErrors.fullName ? 'has-error' : ''}`}
                  placeholder="Priyanshi Rai"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                <span className="input-icon-btn" style={{ pointerEvents: 'none' }}>
                  <User size={16} />
                </span>
              </div>
              {fieldErrors.fullName && <span className="field-error">{fieldErrors.fullName}</span>}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email" className="form-label">
              Email Address
            </label>
            <div className="input-with-icon">
              <input
                id="auth-email"
                type="email"
                className={`form-input ${fieldErrors.email ? 'has-error' : ''}`}
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <span className="input-icon-btn" style={{ pointerEvents: 'none' }}>
                <Mail size={16} />
              </span>
            </div>
            {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="auth-password" className="form-label">
              Password
            </label>
            <div className="input-with-icon">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                className={`form-input ${fieldErrors.password ? 'has-error' : ''}`}
                placeholder="Min. 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="input-icon-btn"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
          </div>

          {mode === 'signup' && (
            <div className="form-group">
              <label htmlFor="auth-confirm" className="form-label">
                Confirm Password
              </label>
              <input
                id="auth-confirm"
                type={showPassword ? 'text' : 'password'}
                className={`form-input ${fieldErrors.confirmPassword ? 'has-error' : ''}`}
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              {fieldErrors.confirmPassword && (
                <span className="field-error">{fieldErrors.confirmPassword}</span>
              )}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 18,
              fontSize: '0.86rem',
            }}
          >
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Remember me</span>
            </label>

            {mode === 'login' && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: 0 }}
                onClick={() => {
                  setForgotEmail(email);
                  setForgotMessage('');
                  setForgotOpen(true);
                }}
              >
                Forgot password?
              </button>
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={16} className="spin" />
                {mode === 'signup' ? 'Creating Account...' : 'Signing In...'}
              </>
            ) : (
              <>
                <Lock size={15} />
                {mode === 'signup' ? 'Create Account' : 'Log In'}
              </>
            )}
          </button>
        </form>

        {!backendOnline && (
          <div style={{ marginTop: 12 }}>
            <button
              type="button"
              className="btn btn-secondary btn-full btn-sm"
              onClick={() => {
                loginDemoUser();
                navigate('/');
              }}
            >
              <ShieldCheck size={15} />
              Quick Demo Sign-In
            </button>
          </div>
        )}

        <div
          style={{
            marginTop: 18,
            paddingTop: 14,
            borderTop: '1px solid var(--color-border)',
            textAlign: 'center',
            fontSize: '0.86rem',
            color: 'var(--color-secondary)',
          }}
        >
          {mode === 'signup' ? (
            <>
              Already have an account?{' '}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: 0, color: 'var(--color-primary)', fontWeight: 600 }}
                onClick={() => switchMode('login')}
              >
                Log in
              </button>
            </>
          ) : (
            <>
              New to RiskLens?{' '}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: 0, color: 'var(--color-primary)', fontWeight: 600 }}
                onClick={() => switchMode('signup')}
              >
                Create an account
              </button>
            </>
          )}
        </div>
      </div>

      {forgotOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="forgot-heading">
          <div className="modal-card">
            <h2 id="forgot-heading" style={{ fontSize: '1.15rem', marginBottom: 8 }}>
              Password Recovery
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--color-secondary)', marginBottom: 14 }}>
              Enter your registered email address below.
            </p>
            <form onSubmit={handleForgotSubmit}>
              <div className="form-group">
                <label htmlFor="forgot-input" className="form-label">
                  Email Address
                </label>
                <input
                  id="forgot-input"
                  type="email"
                  className="form-input"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                />
              </div>
              {forgotMessage && (
                <div className="alert alert-info" style={{ marginBottom: 14 }}>
                  {forgotMessage}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setForgotOpen(false)}
                >
                  Close
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
