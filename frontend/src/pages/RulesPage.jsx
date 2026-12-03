import React, { useEffect, useState } from 'react';
import { BookOpen, History, AlertTriangle } from 'lucide-react';
import { SeverityBadge } from '../components/StatusBadge';
import { api } from '../services/api';

export function RulesPage() {
  const [rules, setRules] = useState([]);
  const [versions, setVersions] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([api.getRules(), api.getRuleVersions()])
      .then(([rulesRes, verRes]) => {
        if (!active) return;
        setRules(rulesRes || []);
        setVersions(verRes || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load rules from backend.');
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = rules.filter(
    (r) => categoryFilter === 'all' || r.category === categoryFilter
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Detection Rules &amp; Versions</h1>
          <p className="page-subtitle">
            Inspect active YAML/JSON screening rules, severity weights, thresholds, and rule
            change history.
          </p>
        </div>
        <select
          aria-label="Filter rules by category"
          className="form-select"
          style={{ width: 220 }}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">All Categories</option>
          <option value="url_threats">URL Threats</option>
          <option value="ocr_text">OCR Text</option>
          <option value="qr_codes">QR Codes</option>
          <option value="visual_indicators">Visual Indicators</option>
          <option value="metadata">Metadata</option>
          <option value="multimodal">Multimodal</option>
        </select>
      </div>

      {error && (
        <div className="alert alert-warning">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--color-border)' }}>
          <span className="card-title">
            <BookOpen size={17} />
            Configured Rules ({filtered.length})
          </span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Name &amp; Description</th>
                <th>Modality</th>
                <th>Category</th>
                <th>Severity / Weight</th>
                <th>Threshold</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--color-secondary)' }}>
                    No rules loaded. Connect the FastAPI backend to inspect live rules.
                  </td>
                </tr>
              ) : (
                filtered.map((rule) => (
                  <tr key={rule.id}>
                    <td className="mono">{rule.id}</td>
                    <td style={{ maxWidth: 360 }}>
                      <div style={{ fontWeight: 600 }}>{rule.name}</div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--color-secondary)' }}>
                        {rule.description}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-navy" style={{ textTransform: 'uppercase' }}>
                        {rule.applicable_modality}
                      </span>
                    </td>
                    <td className="mono" style={{ fontSize: '0.8rem' }}>
                      {rule.category}
                    </td>
                    <td>
                      <SeverityBadge severity={rule.severity} />
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-secondary)', marginTop: 3 }}>
                        Weight: {rule.weight}
                      </div>
                    </td>
                    <td className="mono">{rule.threshold}</td>
                    <td>
                      <span className={`badge ${rule.enabled ? 'badge-success' : 'badge-neutral'}`}>
                        {rule.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 12 }}>
          <History size={17} />
          Rule Version History
        </h2>
        {versions.length === 0 ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--color-secondary)' }}>
            No rule version entries available.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Changed By</th>
                  <th>Summary</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => (
                  <tr key={v.id}>
                    <td className="mono">v{v.version}</td>
                    <td>{v.changed_by}</td>
                    <td>{v.change_summary}</td>
                    <td style={{ color: 'var(--color-secondary)' }}>
                      {new Date(v.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
