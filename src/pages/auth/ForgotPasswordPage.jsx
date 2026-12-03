import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import { useAuth, validatePasswordStrength } from '../../context/AuthContext';

export default function ForgotPasswordPage() {
  const { requestPasswordReset, resetPassword } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState('request'); // 'request' | 'reset' | 'done'
  const [email, setEmail] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleRequest = (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Please enter your registered email address.');
      return;
    }
    const res = requestPasswordReset(email);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setIssuedCode(res.code);
    setInfo(`Verification code generated (demo preview: ${res.code}). Enter it below to reset your password.`);
    setStep('reset');
  };

  const handleReset = (e) => {
    e.preventDefault();
    setError('');
    const { valid } = validatePasswordStrength(newPassword);
    if (!valid) {
      setError('New password must be 8+ characters with upper, lower, number, and special symbol.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const res = resetPassword({ email, code, newPassword });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setStep('done');
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo">
            <BrandLogo size={36} />
          </div>
          <h1 className="auth-title">
            {step === 'request' ? 'Forgot password' : step === 'reset' ? 'Reset password' : 'Password updated'}
          </h1>
          <p className="auth-subtitle">
            {step === 'request'
              ? 'Enter your email to receive a reset code'
              : step === 'reset'
              ? 'Set a new password for your account'
              : 'You can now sign in with your new password'}
          </p>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        {info && step === 'reset' && (
          <div className="alert alert-info">
            <span>{info}</span>
          </div>
        )}

        {step === 'request' && (
          <form onSubmit={handleRequest} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="fp-email">
                Email address
              </label>
              <input
                id="fp-email"
                type="email"
                className="form-input"
                placeholder="analyst@risklens.sec"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Send reset code
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleReset} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="fp-code">
                6-digit verification code
              </label>
              <input
                id="fp-code"
                type="text"
                className="form-input mono"
                placeholder={issuedCode || '123456'}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fp-new-pass">
                New password
              </label>
              <div className="input-wrap">
                <input
                  id="fp-new-pass"
                  type={showPass ? 'text' : 'password'}
                  className="form-input has-right-btn"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-right-btn"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fp-confirm-pass">
                Confirm new password
              </label>
              <input
                id="fp-confirm-pass"
                type={showPass ? 'text' : 'password'}
                className="form-input"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Reset password
            </button>
          </form>
        )}

        {step === 'done' && (
          <div>
            <div className="alert alert-success">
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Your password has been successfully updated.</span>
            </div>
            <button type="button" className="btn btn-primary" style={{ width: '100%' }} onClick={() => navigate('/login')}>
              Return to Login
            </button>
          </div>
        )}

        <div className="auth-footer-links">
          <Link to="/login">Back to sign in</Link>
        </div>
      </div>
    </div>
  );
}
