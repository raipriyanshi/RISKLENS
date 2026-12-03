import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileBarChart2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CheckStatusBadge, ClassificationBadge, SeverityBadge } from '../components/StatusBadge';
import { exportAnalysisReportPdf } from '../services/pdfReport';

export default function ReportsPage() {
  const { analyses } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || analyses[0]?.id || '';
  const [selectedId, setSelectedId] = useState(initialId);

  useEffect(() => {
    const qId = searchParams.get('id');
    if (qId) setSelectedId(qId);
  }, [searchParams]);

  const selected = analyses.find((a) => a.id === selectedId) || analyses[0] || null;

  const handleSelect = (id) => {
    setSelectedId(id);
    setSearchParams({ id });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports &amp; Evidence</h1>
          <p className="page-desc">
            Inspect organized explainable detection reports and export formal evidence summaries as PDF.
          </p>
        </div>
        {selected && (
          <button type="button" className="btn btn-primary" onClick={() => exportAnalysisReportPdf(selected)}>
            <Download size={15} />
            <span>Export Report as PDF</span>
          </button>
        )}
      </div>

      {!selected ? (
        <div className="card" style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
          No analysis reports available yet. Run an image, video, or URL analysis to generate a report.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 310px) 1fr', gap: 18, alignItems: 'start' }}>
          {/* Report Selector List */}
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 10 }}>
              SELECT ANALYSIS REPORT ({analyses.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 540, overflowY: 'auto' }}>
              {analyses.map((item) => {
                const active = item.id === selected.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: `1px solid ${active ? 'var(--navy)' : 'var(--border)'}`,
                      background: active ? 'var(--navy-soft)' : 'var(--bg-surface)',
                      cursor: 'pointer',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                      <span className="mono" style={{ fontSize: 11.5, fontWeight: 600 }}>
                        {item.id}
                      </span>
                      <span style={{ fontSize: 11, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                        {item.inputType}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 5 }}>
                      {item.targetName}
                    </div>
                    <ClassificationBadge classification={item.classification} label={item.classificationLabel} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Formal Report Document */}
          <div className="card">
            <div className="card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 14 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <FileBarChart2 size={17} style={{ color: 'var(--navy-text)' }} />
                  <span className="mono" style={{ fontWeight: 700 }}>{selected.id}</span>
                  <ClassificationBadge classification={selected.classification} label={selected.classificationLabel} />
                </div>
                <h2 className="card-title">Structured Rule-Based Evidence Report</h2>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportAnalysisReportPdf(selected)}>
                <Download size={14} />
                <span>Download PDF</span>
              </button>
            </div>

            {/* 1. Submission Info */}
            <section style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>1. Basic Submission Information</h3>
              <div className="grid-2" style={{ gap: 10, fontSize: 13 }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Target / File / URL:</span>{' '}
                  <span className="mono" style={{ wordBreak: 'break-all' }}>{selected.targetName}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Input Modality:</span>{' '}
                  <strong style={{ textTransform: 'uppercase' }}>{selected.inputType}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Analyzed At:</span>{' '}
                  {new Date(selected.createdAt).toLocaleString()}
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Submitted By:</span>{' '}
                  {selected.submittedBy || 'Analyst'}
                </div>
              </div>
            </section>

            {/* 2. Extracted Text & Links */}
            <section style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>2. Extracted Text, Links &amp; Contacts</h3>
              <div style={{ fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div>
                  <strong>URLs:</strong>{' '}
                  {(selected.extractedEvidence?.extractedUrls || []).length
                    ? selected.extractedEvidence.extractedUrls.join(', ')
                    : 'None'}
                </div>
                <div>
                  <strong>Emails:</strong>{' '}
                  {(selected.extractedEvidence?.extractedEmails || []).length
                    ? selected.extractedEvidence.extractedEmails.join(', ')
                    : 'None'}
                </div>
                <div>
                  <strong>Keywords Matched:</strong>{' '}
                  {(selected.extractedEvidence?.keywordsMatched || []).length
                    ? selected.extractedEvidence.keywordsMatched.join(', ')
                    : 'None'}
                </div>
                {selected.extractedEvidence?.extractedText && (
                  <pre
                    style={{
                      margin: '4px 0 0',
                      padding: 10,
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'var(--font-sans)',
                      fontSize: 12.5,
                    }}
                  >
                    {selected.extractedEvidence.extractedText}
                  </pre>
                )}
              </div>
            </section>

            {/* 3. Technical Indicators */}
            <section style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>3. Technical Indicators</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <tbody>
                    {Object.entries(selected.extractedEvidence?.technicalIndicators || {}).map(([k, v]) => (
                      <tr key={k}>
                        <td style={{ fontWeight: 600, width: '35%' }}>{k}</td>
                        <td className="mono" style={{ fontSize: 12.5 }}>{String(v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 4. Rules Evaluated & Triggered */}
            <section style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>
                4. Rules Triggered &amp; Supporting Evidence ({(selected.rulesTriggered || []).length})
              </h3>
              {(selected.rulesTriggered || []).length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No suspicious rules triggered.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selected.rulesTriggered.map((r, idx) => (
                    <div
                      key={`${r.ruleId}-${idx}`}
                      style={{
                        padding: 10,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--suspicious-border)',
                        background: 'var(--suspicious-bg)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <strong style={{ fontSize: 13, color: 'var(--suspicious-text)' }}>
                          <span className="mono">{r.ruleId}</span> — {r.ruleName}
                        </strong>
                        <SeverityBadge severity={r.severity} />
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-primary)' }}>{r.evidence}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 5. Checks Evaluated & Incomplete Checks */}
            <section style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>5. Checks Completed &amp; Unavailable</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(selected.checksCompleted || []).map((c, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12.5, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                    <div>
                      <strong>{c.name}:</strong> {c.detail}
                    </div>
                    <CheckStatusBadge status={c.status} />
                  </div>
                ))}
                {(selected.checksUnavailable || []).map((u, idx) => (
                  <div key={`u-${idx}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12.5, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                    <div>
                      <strong>{u.name}:</strong> {u.detail}
                    </div>
                    <CheckStatusBadge status="unavailable" />
                  </div>
                ))}
              </div>
            </section>

            {/* 6. Final Assessment */}
            <section>
              <h3 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 6 }}>6. Final Assessment</h3>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>{selected.summaryMessage}</p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
