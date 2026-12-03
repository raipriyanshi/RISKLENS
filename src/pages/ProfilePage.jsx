import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, LogOut, Shield, User } from 'lucide-react';
import { useAuth, validatePasswordStrength } from '../context/AuthContext';
import { useApp } from '../context/AppContext';

export default function ProfilePage() {
  const { currentUser, updateProfile, changePassword, logout } = useAuth();
  const { theme, toggleTheme } = useApp();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [department, setDepartment] = useState(currentUser?.department || 'Security Operations');
  const [notifications, setNotifications] = useState(
    currentUser?.notifications || {
      suspiciousAlerts: true,
      weeklyDigest: true,
      incompleteWarnings: true,
    }
  );

  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const [profileMsg, setProfileMsg] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passError, setPassError] = useState('');

  const handleSaveProfile = (e) => {
    e.preventDefault();
    updateProfile({ fullName, department, notifications });
    setProfileMsg('Profile and notification preferences saved.');
    setTimeout(() => setProfileMsg(''), 3000);
  };

  const handleChangePassword = (e) => {
    e.preventDefault();
    setPassError('');
    setPassMsg('');
    const { valid } = validatePasswordStrength(newPass);
    if (!valid) {
      setPassError('New password must be 8+ characters with upper, lower, number, and special character.');
      return;
    }
    if (newPass !== confirmPass) {
      setPassError('New passwords do not match.');
      return;
    }
    const res = changePassword(currPass, newPass);
    if (!res.ok) {
      setPassError(res.error);
      return;
    }
    setCurrPass('');
    setNewPass('');
    setConfirmPass('');
    setPassMsg('Password changed successfully.');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">User Profile</h1>
          <p className="page-desc">Manage your account details, password, notification settings, and display theme.</p>
        </div>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          <LogOut size={15} />
          <span>Logout</span>
        </button>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Account & Preferences */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="kpi-icon" style={{ background: 'var(--navy-soft)', color: 'var(--navy-text)' }}>
                <User size={19} />
              </span>
              <div>
                <h2 className="card-title">{currentUser?.fullName}</h2>
                <p className="card-subtitle">
                  {currentUser?.email} · Role: <strong>{currentUser?.role}</strong>
                </p>
              </div>
            </div>
            <Shield size={17} style={{ color: 'var(--text-muted)' }} />
          </div>

          {profileMsg && (
            <div className="alert alert-success">
              <CheckCircle2 size={16} />
              <span>{profileMsg}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile}>
            <div className="form-group">
              <label className="form-label" htmlFor="prof-name">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                className="form-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-dept">
                Team / Department
              </label>
              <input
                id="prof-dept"
                type="text"
                className="form-input"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>

            <div style={{ margin: '16px 0', paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>Notification Preferences</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(notifications.suspiciousAlerts)}
                    onChange={(e) =>
                      setNotifications((n) => ({ ...n, suspiciousAlerts: e.target.checked }))
                    }
                  />
                  <span>Highlight high-severity suspicious rule triggers</span>
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(notifications.incompleteWarnings)}
                    onChange={(e) =>
                      setNotifications((n) => ({ ...n, incompleteWarnings: e.target.checked }))
                    }
                  />
                  <span>Warn when verification checks are unavailable</span>
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(notifications.weeklyDigest)}
                    onChange={(e) =>
                      setNotifications((n) => ({ ...n, weeklyDigest: e.target.checked }))
                    }
                  />
                  <span>Include analysis summary digest</span>
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Current Theme: <strong style={{ textTransform: 'capitalize' }}>{theme}</strong>
              </span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={toggleTheme}>
                Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
              </button>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Save Profile Changes
            </button>
          </form>
        </div>

        {/* Change Password */}
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 4 }}>
            Change Password
          </h2>
          <p className="card-subtitle" style={{ marginBottom: 16 }}>
            Update your credentials regularly to keep your workspace secure.
          </p>

          {passError && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{passError}</span>
            </div>
          )}

          {passMsg && (
            <div className="alert alert-success">
              <CheckCircle2 size={16} />
              <span>{passMsg}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword}>
            <div className="form-group">
              <label className="form-label" htmlFor="cp-curr">
                Current Password
              </label>
              <input
                id="cp-curr"
                type="password"
                className="form-input"
                value={currPass}
                onChange={(e) => setCurrPass(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cp-new">
                New Password
              </label>
              <input
                id="cp-new"
                type="password"
                className="form-input"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cp-conf">
                Confirm New Password
              </label>
              <input
                id="cp-conf"
                type="password"
                className="form-input"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-secondary" style={{ width: '100%' }}>
              Update Password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
