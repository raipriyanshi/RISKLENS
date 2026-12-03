import React, { useState } from 'react';
import { CheckCircle2, Lock, Plus, RefreshCw, RotateCcw, Server, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { SeverityBadge } from '../components/StatusBadge';

export default function SettingsPage() {
  const { currentUser, login } = useAuth();
  const {
    theme,
    setTheme,
    ruleConfig,
    updateRuleConfig,
    resetDefaults,
    activityLog,
    backendOnline,
    refreshBackendHealth,
  } = useApp();

  const isAdmin = currentUser?.role === 'Administrator';

  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleDesc, setNewRuleDesc] = useState('');
  const [newRuleCategory, setNewRuleCategory] = useState('url');
  const [newRuleSeverity, setNewRuleSeverity] = useState('Medium');

  const [newKeyword, setNewKeyword] = useState('');
  const [newTrustedDomain, setNewTrustedDomain] = useState('');
  const [newBlacklistDomain, setNewBlacklistDomain] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const notify = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const toggleRule = (ruleId) => {
    if (!isAdmin) return;
    updateRuleConfig(
      (prev) => ({
        ...prev,
        rules: prev.rules.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r)),
      }),
      currentUser.fullName,
      `Toggled rule ${ruleId}`
    );
    notify(`Updated rule ${ruleId}.`);
  };

  const handleAddRule = (e) => {
    e.preventDefault();
    if (!isAdmin || !newRuleName.trim()) return;
    const id = `RULE-CUSTOM-${Math.floor(100 + Math.random() * 899)}`;
    updateRuleConfig(
      (prev) => ({
        ...prev,
        rules: [
          ...prev.rules,
          {
            id,
            name: newRuleName.trim(),
            description: newRuleDesc.trim() || 'Custom administrator-defined phishing rule.',
            category: newRuleCategory,
            severity: newRuleSeverity,
            enabled: true,
          },
        ],
      }),
      currentUser.fullName,
      `Added custom detection rule ${id} (${newRuleName.trim()})`
    );
    setNewRuleName('');
    setNewRuleDesc('');
    notify(`Added custom rule ${id}.`);
  };

  const addListItem = (field, value, setter, label) => {
    if (!isAdmin) return;
    const clean = value.trim().toLowerCase();
    if (!clean) return;
    if (ruleConfig[field].includes(clean)) {
      notify(`"${clean}" is already present in ${label}.`);
      return;
    }
    updateRuleConfig(
      (prev) => ({ ...prev, [field]: [...prev[field], clean] }),
      currentUser.fullName,
      `Added "${clean}" to ${label}`
    );
    setter('');
    notify(`Added "${clean}" to ${label}.`);
  };

  const removeListItem = (field, value, label) => {
    if (!isAdmin) return;
    updateRuleConfig(
      (prev) => ({ ...prev, [field]: prev[field].filter((x) => x !== value) }),
      currentUser.fullName,
      `Removed "${value}" from ${label}`
    );
  };

  const updateSystemField = (key, val) => {
    if (!isAdmin && key !== 'backendUrl' && key !== 'preferBackend') return;
    updateRuleConfig(
      (prev) => ({
        ...prev,
        systemConfig: { ...prev.systemConfig, [key]: val },
      }),
      currentUser?.fullName || 'User',
      `Updated system setting "${key}"`
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings &amp; Rule Administration</h1>
          <p className="page-desc">
            Configure theme preferences, FastAPI backend connection, detection rules, suspicious keywords, trusted
            domains, and upload limits.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              resetDefaults(currentUser.fullName);
              notify('Restored default rules, threat lists, and upload limits.');
            }}
          >
            <RotateCcw size={15} />
            <span>Restore Defaults</span>
          </button>
        )}
      </div>

      {statusMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{statusMsg}</span>
        </div>
      )}

      {!isAdmin && (
        <div className="alert alert-warning" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={16} />
            <span>
              <strong>Read-Only Administration View:</strong> Signed in as <em>{currentUser?.role}</em>. Only
              authorized Administrators can modify detection rules, threat lists, or upload limits.
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              login('admin@risklens.sec', 'Admin@2026', true);
              notify('Switched to Administrator demo session.');
            }}
          >
            Switch to Demo Admin
          </button>
        </div>
      )}

      {/* Appearance & Backend Integration */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 10 }}>
            Theme &amp; Display
          </h2>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTheme('light')}
            >
              Light Mode
            </button>
            <button
              type="button"
              className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTheme('dark')}
            >
              Dark Mode
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-header" style={{ marginBottom: 10 }}>
            <div>
              <h2 className="card-title">FastAPI Backend Integration</h2>
              <p className="card-subtitle">
                Status: {backendOnline ? 'Connected (Tesseract / FFmpeg / WHOIS available)' : 'Offline (Using Client Rule Engine)'}
              </p>
            </div>
            <Server size={18} style={{ color: 'var(--text-muted)' }} />
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <input
              type="url"
              className="form-input mono"
              value={ruleConfig.systemConfig?.backendUrl || ''}
              onChange={(e) => updateSystemField('backendUrl', e.target.value)}
            />
            <button type="button" className="btn btn-secondary" onClick={refreshBackendHealth}>
              <RefreshCw size={14} />
              <span>Test</span>
            </button>
          </div>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={Boolean(ruleConfig.systemConfig?.preferBackend)}
              onChange={(e) => updateSystemField('preferBackend', e.target.checked)}
            />
            <span>Route analysis requests to FastAPI backend when online</span>
          </label>
        </div>
      </div>

      {/* Detection Rules Management */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Predefined Detection Rules ({ruleConfig.rules.length})</h2>
            <p className="card-subtitle">Enable, disable, or add deterministic security rules</p>
          </div>
          <Shield size={18} style={{ color: 'var(--navy-text)' }} />
        </div>

        <div className="table-wrap" style={{ marginBottom: isAdmin ? 16 : 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Rule Name &amp; Description</th>
                <th>Category</th>
                <th>Severity</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {ruleConfig.rules.map((r) => (
                <tr key={r.id}>
                  <td className="mono" style={{ fontSize: 12 }}>
                    {r.id}
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.description}</div>
                  </td>
                  <td style={{ textTransform: 'uppercase', fontSize: 12 }}>{r.category}</td>
                  <td>
                    <SeverityBadge severity={r.severity} />
                  </td>
                  <td>
                    <button
                      type="button"
                      disabled={!isAdmin}
                      className={`btn btn-sm ${r.enabled ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => toggleRule(r.id)}
                    >
                      {r.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {isAdmin && (
          <form onSubmit={handleAddRule} style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 10 }}>Add Custom Rule</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr 120px 120px auto', gap: 8 }}>
              <input
                type="text"
                className="form-input"
                placeholder="Rule name"
                value={newRuleName}
                onChange={(e) => setNewRuleName(e.target.value)}
              />
              <input
                type="text"
                className="form-input"
                placeholder="Rule description"
                value={newRuleDesc}
                onChange={(e) => setNewRuleDesc(e.target.value)}
              />
              <select className="form-select" value={newRuleCategory} onChange={(e) => setNewRuleCategory(e.target.value)}>
                <option value="url">URL</option>
                <option value="image">Image</option>
                <option value="video">Video</option>
                <option value="text">Text</option>
              </select>
              <select className="form-select" value={newRuleSeverity} onChange={(e) => setNewRuleSeverity(e.target.value)}>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
              <button type="submit" className="btn btn-primary">
                <Plus size={14} />
                <span>Add</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Keywords, Trusted Domains, Blacklist */}
      <div className="grid-3" style={{ marginBottom: 18 }}>
        {/* Suspicious Keywords */}
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 10 }}>
            Suspicious Keywords ({ruleConfig.suspiciousKeywords.length})
          </h2>
          {isAdmin && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              <input
                type="text"
                className="form-input"
                placeholder="Add keyword..."
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => addListItem('suspiciousKeywords', newKeyword, setNewKeyword, 'Suspicious Keywords')}
              >
                Add
              </button>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
            {ruleConfig.suspiciousKeywords.map((kw) => (
              <span key={kw} className="chip">
                {kw}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => removeListItem('suspiciousKeywords', kw, 'Suspicious Keywords')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--text-muted)' }}
                    aria-label={`Remove ${kw}`}
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Trusted Domains */}
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 10 }}>
            Trusted Domains ({ruleConfig.trustedDomains.length})
          </h2>
          {isAdmin && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              <input
                type="text"
                className="form-input mono"
                placeholder="example.com"
                value={newTrustedDomain}
                onChange={(e) => setNewTrustedDomain(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => addListItem('trustedDomains', newTrustedDomain, setNewTrustedDomain, 'Trusted Domains')}
              >
                Add
              </button>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
            {ruleConfig.trustedDomains.map((dom) => (
              <span key={dom} className="chip mono">
                {dom}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => removeListItem('trustedDomains', dom, 'Trusted Domains')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--text-muted)' }}
                    aria-label={`Remove ${dom}`}
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Blacklisted Phishing Domains */}
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 10 }}>
            Phishing Blacklist ({ruleConfig.blacklistDomains.length})
          </h2>
          {isAdmin && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              <input
                type="text"
                className="form-input mono"
                placeholder="malicious-site.xyz"
                value={newBlacklistDomain}
                onChange={(e) => setNewBlacklistDomain(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => addListItem('blacklistDomains', newBlacklistDomain, setNewBlacklistDomain, 'Phishing Blacklist')}
              >
                Add
              </button>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
            {ruleConfig.blacklistDomains.map((dom) => (
              <span key={dom} className="chip mono">
                {dom}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => removeListItem('blacklistDomains', dom, 'Phishing Blacklist')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--text-muted)' }}
                    aria-label={`Remove ${dom}`}
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Upload Limits & System Activity */}
      <div className="grid-2">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Supported Formats &amp; Upload Limits
          </h2>
          <div className="form-group">
            <label className="form-label">Max Image Size (MB)</label>
            <input
              type="number"
              min={1}
              max={50}
              disabled={!isAdmin}
              className="form-input"
              value={ruleConfig.systemConfig?.maxImageSizeMB || 10}
              onChange={(e) => updateSystemField('maxImageSizeMB', Number(e.target.value) || 10)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Max Video Size (MB)</label>
            <input
              type="number"
              min={5}
              max={250}
              disabled={!isAdmin}
              className="form-input"
              value={ruleConfig.systemConfig?.maxVideoSizeMB || 50}
              onChange={(e) => updateSystemField('maxVideoSizeMB', Number(e.target.value) || 50)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Max Video Duration (Seconds)</label>
            <input
              type="number"
              min={10}
              max={600}
              disabled={!isAdmin}
              className="form-input"
              value={ruleConfig.systemConfig?.maxVideoDurationSec || 180}
              onChange={(e) => updateSystemField('maxVideoDurationSec', Number(e.target.value) || 180)}
            />
          </div>
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            System Activity Log
          </h2>
          <div style={{ maxHeight: 230, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activityLog.map((entry) => (
              <div
                key={entry.id}
                style={{
                  fontSize: 12.5,
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: 11.5 }}>
                  <span>{entry.actor}</span>
                  <span>{new Date(entry.timestamp).toLocaleString()}</span>
                </div>
                <div style={{ marginTop: 2 }}>{entry.action}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
