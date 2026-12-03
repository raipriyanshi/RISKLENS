import React, { useEffect, useState } from 'react';
import { Lock, LogOut, Save, Settings, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api, getStoredToken, setStoredToken } from '../services/api';
import { SeverityBadge } from '../components/StatusBadge';

export function AdminSettingsPage({ onConfigUpdated }) {
  const [token, setToken] = useState(getStoredToken);
  const [adminUser, setAdminUser] = useState(null);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');

  const [settingsForm, setSettingsForm] = useState(null);
  const [imageFormatsText, setImageFormatsText] = useState('');
  const [videoFormatsText, setVideoFormatsText] = useState('');
  const [newApiKey, setNewApiKey] = useState('');
  const [rules, setRules] = useState([]);

  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function loadAdminData() {
    setError('');
    try {
      const [me, cfg, rulesList] = await Promise.all([
        api.getCurrentAdmin(),
        api.getAdminSettings(),
        api.getRules(),
      ]);
      setAdminUser(me);
      setSettingsForm(cfg);
      setImageFormatsText(cfg.supported_image_formats.join(', '));
      setVideoFormatsText(cfg.supported_video_formats.join(', '));
      setRules(rulesList);
    } catch (err) {
      setStoredToken('');
      setToken('');
      setAdminUser(null);
      setError(err.message || 'Session expired. Sign in again.');
    }
  }

  useEffect(() => {
    if (token) {
      loadAdminData();
    }
  }, [token]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.loginAdmin(username, password);
      setStoredToken(res.access_token);
      setToken(res.access_token);
      setPassword('');
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    setStoredToken('');
    setToken('');
    setAdminUser(null);
    setSettingsForm(null);
    setStatusMsg('');
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    try {
      const payload = {
        max_image_size_mb: Number(settingsForm.max_image_size_mb),
        max_video_size_mb: Number(settingsForm.max_video_size_mb),
        max_video_duration_sec: Number(settingsForm.max_video_duration_sec),
        suspicious_score_threshold: Number(settingsForm.suspicious_score_threshold),
        low_risk_max_score: Number(settingsForm.low_risk_max_score),
        enable_google_safe_browsing: settingsForm.enable_google_safe_browsing,
        enable_speech_to_text: settingsForm.enable_speech_to_text,
        supported_image_formats: imageFormatsText.split(',').map((s) => s.trim()).filter(Boolean),
        supported_video_formats: videoFormatsText.split(',').map((s) => s.trim()).filter(Boolean),
      };
      if (newApiKey.trim()) {
        payload.google_safe_browsing_api_key = newApiKey.trim();
      }
      const updated = await api.updateAdminSettings(payload);
      setSettingsForm(updated);
      setNewApiKey('');
      setStatusMsg('System limits and external service settings updated.');
      onConfigUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to update settings.');
    }
  }

  async function handleToggleRule(rule) {
    setError('');
    setStatusMsg('');
    try {
      const updated = await api.updateRule(rule.id, { enabled: !rule.enabled });
      setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)));
      setStatusMsg(`Rule ${rule.id} updated and version history bumped.`);
      onConfigUpdated?.();
    } catch (err) {
      setError(err.message || 'Unable to update rule.');
    }
  }

  async function handleRuleWeightUpdate(rule, weight) {
    setError('');
    setStatusMsg('');
    try {
      const updated = await api.updateRule(rule.id, { weight: Number(weight) });
      setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)));
      setStatusMsg(`Updated weight for rule ${rule.id} and recorded new version.`);
      onConfigUpdated?.();
    } catch (err) {
      setError(err.message || 'Unable to update rule weight.');
    }
  }

  if (!token || !adminUser) {
    return (
      <div style={{ maxWidth: 440, margin: '24px auto' }}>
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Lock size={20} color="#172B4D" />
            <h1 style={{ fontSize: '1.25rem' }}>Administrator Login</h1>
          </div>
          <p style={{ fontSize: '0.88rem', color: 'var(--color-secondary)', marginBottom: 18 }}>
            Sign in with configured backend administrator credentials to adjust upload limits,
            supported formats, rule weights, and API settings.
          </p>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 14 }}>
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label htmlFor="adm-user" className="form-label">
                Username
              </label>
              <input
                id="adm-user"
                className="form-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="adm-pass" className="form-label">
                Password
              </label>
              <input
                id="adm-pass"
                type="password"
                className="form-input"
                placeholder="Configured RISKLENS_ADMIN_PASSWORD"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              <Lock size={15} />
              {loading ? 'Signing in...' : 'Sign In as Administrator'}
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Admin Settings &amp; Rule Controls</h1>
          <p className="page-subtitle">
            Signed in as <code className="mono">{adminUser.username}</code> ({adminUser.role}).
            API secrets remain masked and are never exposed in responses.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
          <LogOut size={14} />
          Sign Out
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}
      {statusMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} />
          <span>{statusMsg}</span>
        </div>
      )}

      {settingsForm && (
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 14 }}>
            <Settings size={17} />
            Limits, Supported Formats &amp; Integrations
          </h2>

          <form onSubmit={handleSaveSettings}>
            <div className="grid-3">
              <div className="form-group">
                <label className="form-label">Max Image Size (MB)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  className="form-input"
                  value={settingsForm.max_image_size_mb}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, max_image_size_mb: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label className="form-label">Max Video Size (MB)</label>
                <input
                  type="number"
                  min={1}
                  max={250}
                  className="form-input"
                  value={settingsForm.max_video_size_mb}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, max_video_size_mb: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label className="form-label">Max Video Duration (seconds)</label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  className="form-input"
                  value={settingsForm.max_video_duration_sec}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, max_video_duration_sec: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Supported Image Formats (comma-separated)</label>
                <input
                  className="form-input mono"
                  value={imageFormatsText}
                  onChange={(e) => setImageFormatsText(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Supported Video Formats (comma-separated)</label>
                <input
                  className="form-input mono"
                  value={videoFormatsText}
                  onChange={(e) => setVideoFormatsText(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-3">
              <div className="form-group">
                <label className="form-label">Suspicious Score Threshold</label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  className="form-input"
                  value={settingsForm.suspicious_score_threshold}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, suspicious_score_threshold: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label className="form-label">Google Safe Browsing Key</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder={`Current: ${settingsForm.google_safe_browsing_masked}`}
                  value={newApiKey}
                  onChange={(e) => setNewApiKey(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ justifyContent: 'center' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settingsForm.enable_google_safe_browsing}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        enable_google_safe_browsing: e.target.checked,
                      })
                    }
                  />
                  <span>Enable Safe Browsing Lookup</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginTop: 8 }}>
                  <input
                    type="checkbox"
                    checked={settingsForm.enable_speech_to_text}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        enable_speech_to_text: e.target.checked,
                      })
                    }
                  />
                  <span>Enable Optional Speech-to-Text</span>
                </label>
              </div>
            </div>

            <button type="submit" className="btn btn-primary">
              <Save size={15} />
              Save Configuration
            </button>
          </form>
        </section>
      )}

      <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--color-border)' }}>
          <h2 className="card-title">Rule Enablement &amp; Weights</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Name</th>
                <th>Severity</th>
                <th>Weight</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{r.id}</td>
                  <td style={{ fontWeight: 500 }}>{r.name}</td>
                  <td>
                    <SeverityBadge severity={r.severity} />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="form-input"
                      style={{ width: 78, padding: '5px 8px' }}
                      defaultValue={r.weight}
                      onBlur={(e) => {
                        if (Number(e.target.value) !== r.weight) {
                          handleRuleWeightUpdate(r, e.target.value);
                        }
                      }}
                    />
                  </td>
                  <td>
                    <span className={`badge ${r.enabled ? 'badge-success' : 'badge-neutral'}`}>
                      {r.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleToggleRule(r)}
                    >
                      {r.enabled ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
