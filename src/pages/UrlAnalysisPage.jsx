import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Globe, Link2, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { analyzeUrlSubmission } from '../engine/ruleEngine';
import { postBackendUrlAnalysis } from '../services/apiClient';

const SAMPLE_URLS = [
  {
    label: 'Phishing Lookalike (Sample)',
    url: 'http://paypa1-secure-verify.xyz/auth/login?redirect=http://198.51.100.24',
  },
  {
    label: 'Trusted Official Domain (Sample)',
    url: 'https://github.com/security',
  },
  {
    label: 'Unverified Domain (Sample)',
    url: 'https://regional-portal-notice-842.org/info',
  },
];

export default function UrlAnalysisPage() {
  const { currentUser } = useAuth();
  const { ruleConfig, backendOnline, addAnalysis } = useApp();
  const navigate = useNavigate();

  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const parsedPreview = useMemo(() => {
    const trimmed = urlInput.trim();
    if (!trimmed) return null;
    try {
      const u = new URL(trimmed);
      return {
        valid: true,
        protocol: u.protocol.replace(':', '').toUpperCase(),
        host: u.hostname,
        path: u.pathname + u.search,
      };
    } catch {
      return { valid: false };
    }
  }, [urlInput]);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError('');
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError('Please paste a website URL including http:// or https://.');
      return;
    }

    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 450));

      let record = null;
      if (backendOnline && ruleConfig.systemConfig?.preferBackend) {
        try {
          record = await postBackendUrlAnalysis(ruleConfig.systemConfig.backendUrl, trimmed, ruleConfig);
        } catch {
          record = null;
        }
      }

      if (!record) {
        record = analyzeUrlSubmission(trimmed, ruleConfig, currentUser?.fullName || 'Analyst');
      }

      if (!record.valid && record.error) {
        setError(record.error);
        setLoading(false);
        return;
      }

      addAnalysis(record);
      navigate(`/results/${record.id}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">URL Checker</h1>
          <p className="page-desc">
            Inspect a website link against deterministic structural rules, brand impersonation checks, HTTPS/TLS
            indicators, redirect parameters, trusted domain allowlists, and phishing blacklists.
          </p>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Submit Website URL</h2>
              <p className="card-subtitle">Paste the full URL (including http:// or https://)</p>
            </div>
            <Link2 size={18} style={{ color: 'var(--text-muted)' }} />
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleAnalyze} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="url-input">
                Target URL
              </label>
              <input
                id="url-input"
                type="url"
                className="form-input mono"
                placeholder="https://example.com/login"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  setError('');
                }}
              />
            </div>

            {parsedPreview && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  marginBottom: 14,
                  fontSize: 12.5,
                }}
              >
                {parsedPreview.valid ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Globe size={14} />
                      <span>
                        Submitted Domain: <strong className="mono">{parsedPreview.host}</strong>
                      </span>
                    </div>
                    <div style={{ color: 'var(--text-muted)' }}>
                      Scheme: <span className="mono">{parsedPreview.protocol}</span> · Path:{' '}
                      <span className="mono">{parsedPreview.path}</span>
                    </div>
                  </div>
                ) : (
                  <span style={{ color: 'var(--amber-text)' }}>
                    URL format incomplete — include <span className="mono">https://</span> or{' '}
                    <span className="mono">http://</span>.
                  </span>
                )}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%' }}>
              {loading ? (
                <>
                  <span className="spinner" />
                  <span>Evaluating URL Rules...</span>
                </>
              ) : (
                <>
                  <Search size={15} />
                  <span>Check URL</span>
                </>
              )}
            </button>
          </form>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>
              DEMONSTRATION SAMPLE URLS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {SAMPLE_URLS.map((s) => (
                <button
                  key={s.url}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ justifyContent: 'space-between', textAlign: 'left' }}
                  onClick={() => {
                    setUrlInput(s.url);
                    setError('');
                  }}
                >
                  <span>{s.label}</span>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {s.url}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 10 }}>
            Rule Checks Performed
          </h2>
          <p className="card-subtitle" style={{ marginBottom: 14 }}>
            Each check explicitly reports whether a rule triggered, passed, or could not be completed.
          </p>

          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
            <li>
              <strong>Known Phishing Blacklist &amp; Trusted Registry:</strong> Cross-checks domain against configured
              threat blacklists and verified benign allowlists.
            </li>
            <li>
              <strong>IP-Based &amp; Homograph Detection:</strong> Flags raw IPv4/IPv6/hex hostnames and{' '}
              <span className="mono">xn--</span> punycode spoofing.
            </li>
            <li>
              <strong>Brand Impersonation &amp; TLD Abuse:</strong> Detects lookalike brand tokens (e.g.,{' '}
              <span className="mono">paypa1</span>) and high-abuse TLDs.
            </li>
            <li>
              <strong>URL Structure &amp; Redirect Parameters:</strong> Checks <span className="mono">@</span> userinfo,
              excessive subdomains, shorteners, and external <span className="mono">redirect=</span> targets.
            </li>
            <li>
              <strong>HTTPS / SSL/TLS &amp; Domain Age:</strong> Verifies transport scheme locally; live WHOIS age and
              TLS certificate chain checks run when the FastAPI backend is connected, or are transparently marked{' '}
              <em>Unavailable</em> in client-only mode.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
