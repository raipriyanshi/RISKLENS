import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Image as ImageIcon,
  Info,
  Link2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { ClassificationBadge } from '../components/StatusBadge';

export default function DashboardPage() {
  const { currentUser } = useAuth();
  const { analyses, ruleConfig } = useApp();
  const navigate = useNavigate();
  const [launcherOpen, setLauncherOpen] = useState(false);

  const totalCount = analyses.length;
  const suspiciousCount = analyses.filter((a) => a.classification === 'suspicious').length;
  const lowRiskCount = analyses.filter((a) => a.classification === 'low_risk').length;
  const insufficientCount = analyses.filter((a) => a.classification === 'insufficient').length;

  const recentAnalyses = analyses.slice(0, 5);
  const enabledRulesCount = ruleConfig.rules.filter((r) => r.enabled).length;

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {currentUser?.fullName || 'Analyst'}</h1>
          <p className="page-desc">
            RISKLENS evaluates images, videos, and URLs against {enabledRulesCount} deterministic security rules,
            structural checks, and threat registries without black-box AI or machine learning models.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => setLauncherOpen(true)}>
          <Plus size={17} />
          <span>Start New Analysis</span>
        </button>
      </div>

      {/* KPI Metrics */}
      <div className="grid-4" style={{ marginBottom: 22 }}>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Analyses</div>
            <div className="kpi-value">{totalCount}</div>
          </div>
          <span className="kpi-icon" style={{ background: 'var(--navy-soft)', color: 'var(--navy-text)' }}>
            <Activity size={20} />
          </span>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Suspicious Results</div>
            <div className="kpi-value" style={{ color: 'var(--suspicious-text)' }}>
              {suspiciousCount}
            </div>
          </div>
          <span className="kpi-icon" style={{ background: 'var(--suspicious-bg)', color: 'var(--suspicious-text)' }}>
            <ShieldAlert size={20} />
          </span>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Low-Risk Results</div>
            <div className="kpi-value" style={{ color: 'var(--low-text)' }}>
              {lowRiskCount}
            </div>
          </div>
          <span className="kpi-icon" style={{ background: 'var(--low-bg)', color: 'var(--low-text)' }}>
            <CheckCircle2 size={20} />
          </span>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Incomplete Verifications</div>
            <div className="kpi-value" style={{ color: 'var(--amber-text)' }}>
              {insufficientCount}
            </div>
          </div>
          <span className="kpi-icon" style={{ background: 'var(--amber-bg)', color: 'var(--amber-text)' }}>
            <AlertTriangle size={20} />
          </span>
        </div>
      </div>

      {/* Three Primary Analysis Cards */}
      <div className="grid-3" style={{ marginBottom: 22 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <span className="kpi-icon" style={{ background: 'var(--navy-soft)', color: 'var(--navy-text)', width: 36, height: 36 }}>
                <ImageIcon size={18} />
              </span>
              <div>
                <h2 className="card-title">Image Analysis</h2>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>JPG, JPEG, PNG, WEBP</span>
              </div>
            </div>
            <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', fontSize: 13 }}>
              Inspect screenshots and photos for visible text, embedded links, contact emails, EXIF origin tags, and
              brand impersonation rules.
            </p>
          </div>
          <Link to="/analyze/image" className="btn btn-secondary" style={{ width: '100%' }}>
            <span>Analyze Image</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <span className="kpi-icon" style={{ background: 'var(--navy-soft)', color: 'var(--navy-text)', width: 36, height: 36 }}>
                <Video size={18} />
              </span>
              <div>
                <h2 className="card-title">Video Analysis</h2>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>MP4, MOV, AVI</span>
              </div>
            </div>
            <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', fontSize: 13 }}>
              Sample keyframes across video timelines, inspect frame text, links, promotional claims, and transcript
              indicators against security rules.
            </p>
          </div>
          <Link to="/analyze/video" className="btn btn-secondary" style={{ width: '100%' }}>
            <span>Analyze Video</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <span className="kpi-icon" style={{ background: 'var(--navy-soft)', color: 'var(--navy-text)', width: 36, height: 36 }}>
                <Link2 size={18} />
              </span>
              <div>
                <h2 className="card-title">URL Analysis</h2>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Domain, Structure & Threat Checks</span>
              </div>
            </div>
            <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', fontSize: 13 }}>
              Validate URL structure, punycode, IP hostnames, redirect parameters, HTTPS transport, trusted domains, and
              phishing blacklists.
            </p>
          </div>
          <Link to="/analyze/url" className="btn btn-secondary" style={{ width: '100%' }}>
            <span>Check URL</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Recent Analysis History */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Analysis History</h2>
            <p className="card-subtitle">Latest evaluations performed in RISKLENS</p>
          </div>
          <Link to="/history" className="btn btn-ghost btn-sm">
            View all history
          </Link>
        </div>

        {recentAnalyses.length === 0 ? (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
            No analyses recorded yet. Click "Start New Analysis" to inspect an image, video, or URL.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Target / File</th>
                  <th>Type</th>
                  <th>Date & Time</th>
                  <th>Result</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentAnalyses.map((item) => (
                  <tr key={item.id}>
                    <td className="mono" style={{ fontSize: 12 }}>
                      {item.id}
                    </td>
                    <td style={{ maxWidth: 340, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.targetName}
                      {item.isDemoSample && (
                        <span className="chip" style={{ marginLeft: 8, fontSize: 11, padding: '1px 6px' }}>
                          Sample
                        </span>
                      )}
                    </td>
                    <td style={{ textTransform: 'uppercase', fontSize: 12, fontWeight: 600 }}>{item.inputType}</td>
                    <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <ClassificationBadge classification={item.classification} label={item.classificationLabel} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Link to={`/results/${item.id}`} className="btn btn-secondary btn-sm">
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Security Awareness Message */}
      <div className="alert alert-info" style={{ marginBottom: 0 }}>
        <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 1, color: 'var(--navy-text)' }} />
        <div>
          <strong>Security Awareness:</strong> Always verify urgent account alerts, OTP requests, or promotional prize
          links through an institution&apos;s official website or app rather than clicking links inside screenshots or
          videos. When RISKLENS reports <em>Low Risk</em>, it indicates no configured rules were triggered—not a
          guarantee of authenticity.
        </div>
      </div>

      {/* Start New Analysis Modal */}
      {launcherOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="launcher-title">
          <div className="modal-card">
            <div className="card-header">
              <div>
                <h2 id="launcher-title" className="card-title">
                  Start New Analysis
                </h2>
                <p className="card-subtitle">Select the type of digital content to evaluate</p>
              </div>
              <button type="button" className="btn-icon" onClick={() => setLauncherOpen(false)} aria-label="Close modal">
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between', padding: '14px 16px' }}
                onClick={() => {
                  setLauncherOpen(false);
                  navigate('/analyze/image');
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <ImageIcon size={18} />
                  <span>
                    <strong>Image / Screenshot Analysis</strong>
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>
                      OCR text extraction, EXIF metadata & brand impersonation rules
                    </span>
                  </span>
                </span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between', padding: '14px 16px' }}
                onClick={() => {
                  setLauncherOpen(false);
                  navigate('/analyze/video');
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <Video size={18} />
                  <span>
                    <strong>Video Clip Analysis</strong>
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>
                      Keyframe sampling, frame text & promotional claim checks
                    </span>
                  </span>
                </span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between', padding: '14px 16px' }}
                onClick={() => {
                  setLauncherOpen(false);
                  navigate('/analyze/url');
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <Link2 size={18} />
                  <span>
                    <strong>Website URL Checker</strong>
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>
                      Domain, TLS/HTTPS, redirect, blacklist & trusted registry checks
                    </span>
                  </span>
                </span>
                <ArrowRight size={16} />
              </button>
            </div>

            <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'var(--text-muted)' }}>
              <Info size={14} />
              <span>All evaluations execute transparent, configurable detection rules.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
