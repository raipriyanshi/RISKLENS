import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  PlusCircle,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CheckStatusBadge, ClassificationBadge, SeverityBadge } from '../components/StatusBadge';
import { exportAnalysisReportPdf } from '../services/pdfReport';

export default function AnalysisResultsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { analyses } = useApp();
  const [showRawDetails, setShowRawDetails] = useState(false);

  const record = analyses.find((a) => a.id === id);

  if (!record) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h1 className="page-title" style={{ marginBottom: 8 }}>
          Analysis Record Not Found
        </h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
          The requested analysis report ({id}) does not exist or was deleted.
        </p>
        <Link to="/dashboard" className="btn btn-primary">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const ev = record.extractedEvidence || {};
  const analyzeAnotherPath = `/analyze/${record.inputType}`;

  const bannerIcon = {
    low_risk: <CheckCircle2 size={26} style={{ color: 'var(--low-text)', flexShrink: 0 }} />,
    suspicious: <ShieldAlert size={26} style={{ color: 'var(--suspicious-text)', flexShrink: 0 }} />,
    insufficient: <AlertTriangle size={26} style={{ color: 'var(--amber-text)', flexShrink: 0 }} />,
  }[record.classification];

  return (
    <div>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <span className="mono" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {record.id}
            </span>
            <ClassificationBadge classification={record.classification} label={record.classificationLabel} />
            {record.isDemoSample && <span className="chip">Demonstration Sample</span>}
          </div>
          <h1 className="page-title">Analysis Results</h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-primary" onClick={() => exportAnalysisReportPdf(record)}>
            <Download size={15} />
            <span>Download Report</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate(`/reports?id=${encodeURIComponent(record.id)}`)}
          >
            <FileText size={15} />
            <span>View Analysis Details</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => navigate(analyzeAnotherPath)}>
            <PlusCircle size={15} />
            <span>Analyze Another File</span>
          </button>
          <Link to="/dashboard" className="btn btn-ghost">
            <ArrowLeft size={15} />
            <span>Return to Dashboard</span>
          </Link>
        </div>
      </div>

      {/* Primary Classification Banner */}
      <div className={`result-banner ${record.classification}`}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, maxWidth: 820 }}>
          {bannerIcon}
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 4 }}>
              Final Assessment: {record.classificationLabel}
            </div>
            <div style={{ fontSize: 13.5 }}>{record.summaryMessage}</div>
            {record.inputType === 'url' && ev.trustedMatch && record.classification === 'low_risk' && (
              <div style={{ marginTop: 6, fontSize: 12.5, fontWeight: 500 }}>
                Threat Intelligence Note: Domain matched verified benign allowlist ({ev.trustedMatch}).
              </div>
            )}
          </div>
        </div>
        <div style={{ fontSize: 12.5, textAlign: 'right' }}>
          <div>
            <strong>Analyzed:</strong> {new Date(record.createdAt).toLocaleString()}
          </div>
          <div>
            <strong>Input Type:</strong> {record.inputType.toUpperCase()}
          </div>
        </div>
      </div>

      {/* Submission Metadata */}
      <div className="card" style={{ marginBottom: 18 }}>
        <h2 className="card-title" style={{ marginBottom: 12 }}>
          Submission Overview
        </h2>
        <div className="grid-4">
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Analysis Date &amp; Time</div>
            <div style={{ fontWeight: 500 }}>{new Date(record.createdAt).toLocaleString()}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Input Type</div>
            <div style={{ fontWeight: 600, textTransform: 'uppercase' }}>{record.inputType}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Submitted File / Domain</div>
            <div className="mono" style={{ fontSize: 12.5, wordBreak: 'break-all' }}>
              {ev.domain || record.targetName}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Rules Triggered</div>
            <div style={{ fontWeight: 600 }}>{(record.rulesTriggered || []).length} rule(s)</div>
          </div>
        </div>
      </div>

      {/* Rules Triggered */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Rules Triggered ({(record.rulesTriggered || []).length})</h2>
            <p className="card-subtitle">Deterministic security rules matched against extracted evidence</p>
          </div>
        </div>

        {(record.rulesTriggered || []).length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            No suspicious detection rules were triggered for the evaluated evidence.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rule ID</th>
                  <th>Rule Name</th>
                  <th>Severity</th>
                  <th>Supporting Evidence</th>
                </tr>
              </thead>
              <tbody>
                {record.rulesTriggered.map((r, idx) => (
                  <tr key={`${r.ruleId}-${idx}`}>
                    <td className="mono" style={{ fontSize: 12 }}>
                      {r.ruleId}
                    </td>
                    <td style={{ fontWeight: 600 }}>{r.ruleName}</td>
                    <td>
                      <SeverityBadge severity={r.severity} />
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{r.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Evidence Extracted & Technical Indicators */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Evidence Extracted
          </h2>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Extracted URLs</div>
            {(ev.extractedUrls || []).length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {ev.extractedUrls.map((u) => (
                  <code key={u} className="mono" style={{ fontSize: 12, wordBreak: 'break-all' }}>
                    {u}
                  </code>
                ))}
              </div>
            ) : (
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>None detected</span>
            )}
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Extracted Email Addresses</div>
            {(ev.extractedEmails || []).length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ev.extractedEmails.map((em) => (
                  <span key={em} className="chip mono">
                    {em}
                  </span>
                ))}
              </div>
            ) : (
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>None detected</span>
            )}
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Matched Suspicious Keywords</div>
            {(ev.keywordsMatched || []).length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ev.keywordsMatched.map((kw) => (
                  <span key={kw} className="chip">
                    {kw}
                  </span>
                ))}
              </div>
            ) : (
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>None matched</span>
            )}
          </div>

          {ev.extractedText && (
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Visible / Transcript Text</div>
              <pre
                style={{
                  margin: 0,
                  padding: 10,
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  whiteSpace: 'pre-wrap',
                  fontSize: 12.5,
                  fontFamily: 'var(--font-sans)',
                }}
              >
                {ev.extractedText}
              </pre>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Technical Indicators
          </h2>
          {ev.technicalIndicators && Object.keys(ev.technicalIndicators).length > 0 ? (
            <div className="table-wrap">
              <table className="data-table">
                <tbody>
                  {Object.entries(ev.technicalIndicators).map(([k, v]) => (
                    <tr key={k}>
                      <td style={{ fontWeight: 600, width: '38%', color: 'var(--text-secondary)' }}>{k}</td>
                      <td className="mono" style={{ fontSize: 12.5, wordBreak: 'break-all' }}>
                        {String(v)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ color: 'var(--text-muted)' }}>No technical indicators recorded.</div>
          )}

          {ev.sampledFrames?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>Sampled Video Frames</div>
              <div className="frame-grid">
                {ev.sampledFrames.map((f) => (
                  <div key={f.index} className="frame-card">
                    <img src={f.dataUrl} alt={`Frame ${f.index}`} />
                    <div className="frame-card-body">
                      Frame #{f.index} · <span className="mono">{f.timestampLabel}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Checks Completed & Checks Unavailable */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Checks Completed ({(record.checksCompleted || []).length})
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(record.checksCompleted || []).map((c, idx) => (
              <div
                key={`${c.name}-${idx}`}
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                  <strong style={{ fontSize: 13 }}>{c.name}</strong>
                  <CheckStatusBadge status={c.status} />
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{c.detail}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Checks Unavailable ({(record.checksUnavailable || []).length})
          </h2>
          {(record.checksUnavailable || []).length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>All configured checks completed.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {record.checksUnavailable.map((u, idx) => (
                <div
                  key={`${u.name}-${idx}`}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--amber-border)',
                    background: 'var(--amber-bg)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <strong style={{ fontSize: 13, color: 'var(--amber-text)' }}>{u.name}</strong>
                    <CheckStatusBadge status="unavailable" />
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--amber-text)' }}>{u.detail}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowRawDetails((v) => !v)}
            >
              {showRawDetails ? 'Hide Structured Audit JSON' : 'Inspect Structured Audit JSON'}
            </button>
            {showRawDetails && (
              <pre
                className="mono"
                style={{
                  marginTop: 8,
                  padding: 10,
                  maxHeight: 220,
                  overflow: 'auto',
                  fontSize: 11.5,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-subtle)',
                }}
              >
                {JSON.stringify(record, null, 2)}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
