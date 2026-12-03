import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Download,
  Trash2,
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  HelpCircle,
  Loader2,
  AlertTriangle,
  Clock,
  Layers,
} from 'lucide-react';
import { CheckStatusBadge, SeverityBadge } from '../components/StatusBadge';
import { api } from '../services/api';

function assessmentMeta(assessment) {
  if (assessment === 'Suspicious') {
    return {
      icon: ShieldAlert,
      bg: 'var(--color-danger-bg)',
      border: 'var(--color-danger-border)',
      color: 'var(--color-danger)',
      label: 'SUSPICIOUS',
    };
  }
  if (assessment === 'Low Risk') {
    return {
      icon: ShieldCheck,
      bg: 'var(--color-success-bg)',
      border: 'var(--color-success-border)',
      color: 'var(--color-success)',
      label: 'LOW RISK',
    };
  }
  return {
    icon: HelpCircle,
    bg: 'var(--color-insufficient-bg)',
    border: 'var(--color-insufficient-border)',
    color: 'var(--color-insufficient)',
    label: 'INSUFFICIENT INFORMATION',
  };
}

export function ReportPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [report, setReport] = useState(location.state?.report || null);
  const [loading, setLoading] = useState(!location.state?.report);
  const [error, setError] = useState('');

  useEffect(() => {
    if (location.state?.report?.id === id) {
      setReport(location.state.report);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    api
      .getReport(id)
      .then((data) => {
        if (active) setReport(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load report.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, location.state]);

  async function handleDelete() {
    if (!report) return;
    try {
      await api.deleteHistory(report.id);
      navigate('/history');
    } catch (err) {
      setError(err.message || 'Unable to delete report.');
    }
  }

  function handleDownload() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `risklens-report-${report.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 48 }}>
        <Loader2 size={28} className="spin" style={{ marginBottom: 10 }} />
        <p style={{ color: 'var(--color-secondary)' }}>Loading analysis report...</p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="alert alert-danger">
          <AlertTriangle size={18} />
          <span>{error || 'Report not found.'}</span>
        </div>
        <div>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
            Back to Analyze
          </button>
        </div>
      </div>
    );
  }

  const meta = assessmentMeta(report.overall_assessment);
  const Icon = meta.icon;
  const extracted = report.extracted || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page-title">Explainable Screening Report</h1>
            <span className="badge badge-navy mono">{report.id}</span>
          </div>
          <p className="page-subtitle">
            Traceable findings generated with rule version <code className="mono">v{report.rule_version}</code>
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/')}>
            <ArrowLeft size={14} />
            New Screening
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownload}>
            <Download size={14} />
            Download JSON
          </button>
          <button type="button" className="btn btn-danger-outline btn-sm" onClick={handleDelete}>
            <Trash2 size={14} />
            Delete Report
          </button>
        </div>
      </div>

      {/* Assessment Banner */}
      <section
        className="card"
        style={{ backgroundColor: meta.bg, borderColor: meta.border, borderWidth: 1.5 }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', flex: '1 1 420px' }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                backgroundColor: '#FFFFFF',
                border: `1px solid ${meta.border}`,
                color: meta.color,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Icon size={24} />
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.06em', color: meta.color }}>
                OVERALL ASSESSMENT: {meta.label}
              </div>
              <p style={{ marginTop: 4, fontSize: '0.96rem', fontWeight: 500 }}>
                {report.plain_language_summary}
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              gap: 16,
              alignItems: 'center',
              padding: '10px 16px',
              borderRadius: 8,
              backgroundColor: '#FFFFFF',
              border: `1px solid ${meta.border}`,
            }}
          >
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-secondary)' }}>Rule Score</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700, color: meta.color }}>
                {report.risk_score}/100
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-secondary)' }}>Severity</div>
              <div style={{ marginTop: 3 }}>
                <SeverityBadge severity={report.severity_level} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metadata Row */}
      <section className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Input Modality</div>
          <div style={{ marginTop: 8 }}>
            <span className="badge badge-navy" style={{ textTransform: 'uppercase' }}>
              {report.input_type}
            </span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">
            <span>Processing Time</span>
            <Clock size={15} color="#64748B" />
          </div>
          <div className="stat-value" style={{ fontSize: '1.35rem' }}>
            {report.processing_duration_ms} ms
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">
            <span>Rule Version</span>
            <Layers size={15} color="#64748B" />
          </div>
          <div className="stat-value mono" style={{ fontSize: '1.2rem' }}>
            v{report.rule_version}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Submitted Timestamp</div>
          <div style={{ marginTop: 8, fontSize: '0.88rem', fontWeight: 500 }}>
            {new Date(report.timestamp).toLocaleString()}
          </div>
        </div>
      </section>

      <section className="card">
        <div style={{ fontSize: '0.82rem', color: 'var(--color-secondary)', marginBottom: 6 }}>
          Analyzed Input Target
        </div>
        <div
          className="mono"
          style={{
            padding: '10px 12px',
            backgroundColor: 'var(--bg-page)',
            border: '1px solid var(--color-border)',
            borderRadius: 6,
            wordBreak: 'break-all',
          }}
        >
          {report.input_target}
        </div>
      </section>

      {/* Triggered Rules */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Triggered Rules &amp; Supporting Evidence</h2>
          <span className="badge badge-neutral">{report.triggered_rules.length} triggered</span>
        </div>

        {report.triggered_rules.length === 0 ? (
          <p style={{ fontSize: '0.9rem', color: 'var(--color-secondary)' }}>
            No predefined security rules were triggered on the inspected evidence.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Severity / Weight</th>
                  <th>Plain-Language Explanation</th>
                  <th>Supporting Evidence</th>
                </tr>
              </thead>
              <tbody>
                {report.triggered_rules.map((tr) => (
                  <tr key={tr.rule_id}>
                    <td>
                      <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--color-secondary)' }}>
                        {tr.rule_id}
                      </div>
                      <div style={{ fontWeight: 600 }}>{tr.name}</div>
                    </td>
                    <td>
                      <SeverityBadge severity={tr.severity} />
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-secondary)', marginTop: 4 }}>
                        Weight: +{tr.weight}
                      </div>
                    </td>
                    <td style={{ maxWidth: 320 }}>{tr.explanation}</td>
                    <td style={{ fontSize: '0.84rem' }}>
                      <ul style={{ margin: 0, paddingLeft: 16 }}>
                        {tr.supporting_evidence.map((ev, idx) => (
                          <li key={idx}>{ev}</li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Technical Checks with Provenance & Failed/Unavailable */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Technical Checks &amp; Provenance
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {report.checks.map((chk, i) => (
              <div key={i} className="stage-item">
                <div>
                  <div style={{ fontWeight: 600 }}>{chk.name}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-secondary)' }}>
                    {chk.detail}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-secondary)', marginTop: 2 }}>
                    Source: <span className="mono">{chk.source}</span>
                  </div>
                </div>
                <CheckStatusBadge status={chk.status} />
              </div>
            ))}
          </div>
        </section>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h2 className="card-title" style={{ marginBottom: 10 }}>
              Extracted Artifacts
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.86rem' }}>
              {extracted.ocr_text !== null && extracted.ocr_text !== undefined && (
                <div>
                  <strong>OCR Text:</strong>
                  <div
                    className="mono"
                    style={{
                      marginTop: 4,
                      padding: 8,
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 6,
                      whiteSpace: 'pre-wrap',
                      maxHeight: 160,
                      overflowY: 'auto',
                    }}
                  >
                    {extracted.ocr_text || '(None extracted)'}
                  </div>
                </div>
              )}
              {extracted.detected_urls?.length > 0 && (
                <div>
                  <strong>Detected URLs:</strong>{' '}
                  <span className="mono">{extracted.detected_urls.join(', ')}</span>
                </div>
              )}
              {extracted.qr_codes?.length > 0 && (
                <div>
                  <strong>QR Codes:</strong>{' '}
                  <span className="mono">
                    {extracted.qr_codes.map((q) => q.data).join(', ')}
                  </span>
                </div>
              )}
              {extracted.redirects?.length > 0 && (
                <div>
                  <strong>Redirect Chain:</strong>{' '}
                  <span className="mono">{extracted.redirects.join(' → ')}</span>
                </div>
              )}
              {extracted.dns_info && (
                <div>
                  <strong>DNS IPs:</strong>{' '}
                  <span className="mono">{(extracted.dns_info.resolved_ips || []).join(', ')}</span>
                </div>
              )}
              {extracted.tls_info && (
                <div>
                  <strong>TLS Issuer:</strong> {extracted.tls_info.issuer_org || 'CA'} (Expires:{' '}
                  {extracted.tls_info.not_after})
                </div>
              )}
            </div>
          </div>

          <div>
            <h3 style={{ fontSize: '0.95rem', marginBottom: 8 }}>
              Failed, Skipped, or Unavailable Checks
            </h3>
            {report.failed_or_unavailable_checks.length === 0 ? (
              <div className="alert alert-success">All checks completed cleanly.</div>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem' }}>
                {report.failed_or_unavailable_checks.map((item, i) => (
                  <li key={i} style={{ marginBottom: 4 }}>
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <div className="alert alert-warning">
        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>{report.disclaimer}</span>
      </div>
    </div>
  );
}
