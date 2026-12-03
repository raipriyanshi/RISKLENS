import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }
    const res = login(email, password, remember);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigate('/dashboard');
  };

  const fillDemo = (role) => {
    setError('');
    if (role === 'admin') {
      setEmail('admin@risklens.sec');
      setPassword('Admin@2026');
    } else {
      setEmail('analyst@risklens.sec');
      setPassword('RiskLens@2026');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo">
            <BrandLogo size={36} />
          </div>
          <h1 className="auth-title">Sign in</h1>
          <p className="auth-subtitle">Rule-Based Phishing Detection System</p>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              placeholder="name@organization.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">
              Password
            </label>
            <div className="input-wrap">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="form-input has-right-btn"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="input-right-btn"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="form-row-between">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              <span>Remember me</span>
            </label>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            Login
          </button>
        </form>

        <div className="auth-footer-links">
          <div>
            New to RISKLENS? <Link to="/register">Create an account</Link>
          </div>
          <div style={{ marginTop: 10, fontSize: 12 }}>
            Demo access:{' '}
            <button
              type="button"
              onClick={() => fillDemo('analyst')}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--navy-text)',
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Analyst
            </button>
            {' · '}
            <button
              type="button"
              onClick={() => fillDemo('admin')}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--navy-text)',
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Administrator
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
