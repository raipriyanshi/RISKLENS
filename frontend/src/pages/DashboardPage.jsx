import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ShieldAlert,
  ShieldCheck,
  HelpCircle,
  Clock,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { AssessmentBadge, SeverityBadge } from '../components/StatusBadge';
import { api } from '../services/api';

export function DashboardPage() {
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadMetrics() {
    setLoading(true);
    setError('');
    try {
      const data = await api.getDashboard();
      setMetrics(data);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMetrics();
  }, []);

  const dist = metrics?.risk_distribution || {
    Suspicious: 0,
    'Low Risk': 0,
    'Insufficient Information': 0,
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Screening Dashboard</h1>
          <p className="page-subtitle">
            Live SQLite metrics across submissions, risk distribution, latency, and frequent rules.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={loadMetrics}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      <section className="grid-4">
        <div className="stat-card">
          <div className="stat-label">
            <span>Total Submissions</span>
            <BarChart3 size={16} color="#64748B" />
          </div>
          <div className="stat-value">{metrics ? metrics.total_submissions : '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">
            <span>Suspicious</span>
            <ShieldAlert size={16} color="#D9534F" />
          </div>
          <div className="stat-value" style={{ color: 'var(--color-danger)' }}>
            {metrics ? dist.Suspicious : '—'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">
            <span>Low Risk</span>
            <ShieldCheck size={16} color="#23865B" />
          </div>
          <div className="stat-value" style={{ color: 'var(--color-success)' }}>
            {metrics ? dist['Low Risk'] : '—'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">
            <span>Avg Processing Time</span>
            <Clock size={16} color="#3B5B8C" />
          </div>
          <div className="stat-value" style={{ fontSize: '1.45rem' }}>
            {metrics ? `${metrics.average_processing_ms} ms` : '—'}
          </div>
        </div>
      </section>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 14 }}>
            Common Triggered Rules
          </h2>
          {!metrics || metrics.common_triggered_rules.length === 0 ? (
            <p style={{ fontSize: '0.9rem', color: 'var(--color-secondary)' }}>
              No triggered rule trends yet. Submit URLs or media to populate analytics.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {metrics.common_triggered_rules.map((r) => (
                <div key={r.rule_id} className="stage-item">
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--color-secondary)' }}>
                      {r.rule_id}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <SeverityBadge severity={r.severity} />
                    <span className="badge badge-navy">{r.count} hits</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Insufficient Information &amp; Recent Activity</h2>
            <span className="badge badge-insufficient">
              <HelpCircle size={13} />
              {metrics ? dist['Insufficient Information'] : 0} incomplete
            </span>
          </div>
          {!metrics || metrics.recent_submissions.length === 0 ? (
            <p style={{ fontSize: '0.9rem', color: 'var(--color-secondary)' }}>
              No recent submissions recorded.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {metrics.recent_submissions.map((item) => (
                <div key={item.id} className="stage-item">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      className="mono"
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontWeight: 500,
                      }}
                    >
                      {item.input_target}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-secondary)' }}>
                      {item.input_type.toUpperCase()} · {item.processing_duration_ms} ms
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <AssessmentBadge assessment={item.overall_assessment} />
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => navigate(`/report/${item.id}`)}
                    >
                      Open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
