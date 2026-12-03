import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Link2,
  Image as ImageIcon,
  Video,
  Search,
  AlertTriangle,
  Loader2,
  Shield,
  CheckCircle2,
  Trash2,
  Info,
} from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { api, getApiBaseUrl } from '../services/api';

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function HomeAnalyzePage({ publicLimits, backendOnline }) {
  const navigate = useNavigate();

  const [modality, setModality] = useState('url');
  const [urlInput, setUrlInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [videoDurationSec, setVideoDurationSec] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const limits = publicLimits || {
    max_image_size_mb: 15,
    max_video_size_mb: 50,
    max_video_duration_sec: 60,
    supported_image_formats: ['jpg', 'jpeg', 'png', 'webp'],
    supported_video_formats: ['mp4', 'mov', 'avi'],
    rule_version: '1.0.0',
  };

  useEffect(() => {
    return () => {
      if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    };
  }, [mediaPreview]);

  function resetMedia() {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setSelectedFile(null);
    setMediaPreview('');
    setVideoDurationSec(null);
    setError('');
  }

  function handleTabSwitch(nextModality) {
    setModality(nextModality);
    setError('');
  }

  function handleFileSelected(file) {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setSelectedFile(file);
    setMediaPreview(URL.createObjectURL(file));
    setVideoDurationSec(null);
    setError('');
  }

  function validateUrl(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return 'Please enter a URL to screen.';
    try {
      const candidate = trimmed.includes('://') ? trimmed : `https://${trimmed}`;
      const parsed = new URL(candidate);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return `Unsupported scheme "${parsed.protocol}". Use http:// or https://.`;
      }
      if (!parsed.hostname || !parsed.hostname.includes('.')) {
        // Allow localhost or IPv4 too
        const isIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(parsed.hostname);
        if (!isIp && parsed.hostname !== 'localhost') {
          return 'Enter a valid hostname or IP address.';
        }
      }
      return '';
    } catch {
      return 'Invalid URL format. Example: https://example.com/login';
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (modality === 'url') {
      const urlErr = validateUrl(urlInput);
      if (urlErr) {
        setError(urlErr);
        return;
      }
      setSubmitting(true);
      try {
        const report = await api.analyzeUrl(urlInput.trim());
        navigate(`/report/${report.id}`, { state: { report } });
      } catch (err) {
        setError(err.message || 'URL screening failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!selectedFile) {
      setError(`Please select a ${modality} file before running screening.`);
      return;
    }

    if (
      modality === 'video' &&
      videoDurationSec !== null &&
      videoDurationSec > limits.max_video_duration_sec
    ) {
      setError(
        `Video duration (${videoDurationSec.toFixed(1)}s) exceeds the ${limits.max_video_duration_sec}s maximum.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const report =
        modality === 'image'
          ? await api.analyzeImage(selectedFile)
          : await api.analyzeVideo(selectedFile);
      navigate(`/report/${report.id}`, { state: { report } });
    } catch (err) {
      setError(err.message || `${modality} screening failed.`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Polished Landing Hero */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span className="badge badge-navy">
                <Shield size={13} />
                Explainable Rule-Based Screening · Rule Set v{limits.rule_version}
              </span>
            </div>
            <h1 className="page-title">Screen Suspicious Links, Screenshots &amp; Short Videos</h1>
            <p className="page-subtitle">
              RiskLens extracts observable technical, OCR, QR, and URL indicators and evaluates them
              using transparent security rules—clearly distinguishing <strong>Suspicious</strong>,{' '}
              <strong>Low Risk</strong>, and <strong>Insufficient Information</strong>.
            </p>
          </div>
        </div>
      </section>

      {!backendOnline && (
        <div className="alert alert-warning">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>FastAPI Backend Not Reachable:</strong> Start the Python backend server at{' '}
            <code className="mono">{getApiBaseUrl()}</code> to run live URL, OCR, QR, and video
            screening. See the project README for setup commands.
          </div>
        </div>
      )}

      {/* Unified Submission Box */}
      <section className="card" aria-label="Unified Content Submission">
        <div className="card-header">
          <div className="modality-tabs" role="tablist" aria-label="Content type">
            <button
              type="button"
              role="tab"
              aria-selected={modality === 'url'}
              className={`modality-tab ${modality === 'url' ? 'active' : ''}`}
              onClick={() => handleTabSwitch('url')}
            >
              <Link2 size={16} />
              URL
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modality === 'image'}
              className={`modality-tab ${modality === 'image' ? 'active' : ''}`}
              onClick={() => handleTabSwitch('image')}
            >
              <ImageIcon size={16} />
              Image / Screenshot
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modality === 'video'}
              className={`modality-tab ${modality === 'video' ? 'active' : ''}`}
              onClick={() => handleTabSwitch('video')}
            >
              <Video size={16} />
              Short Video
            </button>
          </div>

          <span style={{ fontSize: '0.82rem', color: 'var(--color-secondary)' }}>
            {modality === 'url' && 'Checks syntax, lookalikes, DNS, TLS, redirects & threat feeds'}
            {modality === 'image' &&
              `Formats: ${limits.supported_image_formats.map((f) => f.toUpperCase()).join(', ')} · Max ${limits.max_image_size_mb} MB`}
            {modality === 'video' &&
              `Formats: ${limits.supported_video_formats.map((f) => f.toUpperCase()).join(', ')} · Max ${limits.max_video_size_mb} MB · Max ${limits.max_video_duration_sec}s`}
          </span>
        </div>

        <form onSubmit={handleSubmit}>
          {modality === 'url' && (
            <div>
              <label htmlFor="submission-url" className="form-label">
                Suspicious URL
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <input
                  id="submission-url"
                  type="text"
                  className="form-input mono"
                  style={{ flex: '1 1 320px' }}
                  placeholder="Paste suspicious URL (e.g., http://secure-kyc-update-hdfc.xyz/login/verify)"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    setError('');
                  }}
                />
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      Screening URL...
                    </>
                  ) : (
                    <>
                      <Search size={16} />
                      Analyze URL
                    </>
                  )}
                </button>
              </div>
              <div
                style={{
                  marginTop: 10,
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '0.82rem',
                  color: 'var(--color-secondary)',
                }}
              >
                <span>Sample inputs:</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setUrlInput('http://secure-kyc-update-hdfc.xyz/login/verify')}
                >
                  Phishing Lure Sample
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setUrlInput('http://192.168.10.25/verify-otp')}
                >
                  Raw IP Sample
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setUrlInput('https://docs.python.org/3/')}
                >
                  Trusted Domain Sample
                </button>
              </div>
            </div>
          )}

          {modality === 'image' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {!selectedFile ? (
                <DropZone
                  accept={limits.supported_image_formats.map((f) => `.${f}`).join(',')}
                  allowedExtensions={limits.supported_image_formats}
                  maxSizeMb={limits.max_image_size_mb}
                  title="Drag and drop a screenshot or image here"
                  subtitle={`Supported: ${limits.supported_image_formats
                    .map((f) => f.toUpperCase())
                    .join(', ')} · Maximum size: ${limits.max_image_size_mb} MB`}
                  buttonLabel="Browse Image"
                  icon={ImageIcon}
                  onFileSelected={handleFileSelected}
                  onError={setError}
                />
              ) : (
                <div
                  style={{
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: 16,
                    backgroundColor: 'var(--bg-page)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <img
                    src={mediaPreview}
                    alt="Selected screenshot preview"
                    style={{ maxHeight: 260, objectFit: 'contain', borderRadius: 6 }}
                  />
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <span className="mono">
                      {selectedFile.name} ({formatBytes(selectedFile.size)})
                    </span>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={resetMedia}
                    >
                      <Trash2 size={14} />
                      Remove
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || !selectedFile}
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    Running OpenCV &amp; Tesseract OCR Screening...
                  </>
                ) : (
                  <>
                    <Search size={16} />
                    Analyze Image
                  </>
                )}
              </button>
            </div>
          )}

          {modality === 'video' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {!selectedFile ? (
                <DropZone
                  accept={limits.supported_video_formats.map((f) => `.${f}`).join(',')}
                  allowedExtensions={limits.supported_video_formats}
                  maxSizeMb={limits.max_video_size_mb}
                  title="Drag and drop a short video here"
                  subtitle={`Supported: ${limits.supported_video_formats
                    .map((f) => f.toUpperCase())
                    .join(', ')} · Max ${limits.max_video_size_mb} MB · Max ${limits.max_video_duration_sec}s`}
                  buttonLabel="Browse Video"
                  icon={Video}
                  onFileSelected={handleFileSelected}
                  onError={setError}
                />
              ) : (
                <div
                  style={{
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: 16,
                    backgroundColor: 'var(--bg-page)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <video
                    src={mediaPreview}
                    controls
                    style={{ width: '100%', maxHeight: 260, borderRadius: 6, background: '#0F172A' }}
                    onLoadedMetadata={(ev) => setVideoDurationSec(ev.currentTarget.duration)}
                  />
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <span className="mono">
                      {selectedFile.name} ({formatBytes(selectedFile.size)}
                      {videoDurationSec ? ` · ${videoDurationSec.toFixed(1)}s` : ''})
                    </span>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={resetMedia}
                    >
                      <Trash2 size={14} />
                      Remove
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || !selectedFile}
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    Extracting Frames &amp; Screening Video...
                  </>
                ) : (
                  <>
                    <Search size={16} />
                    Analyze Video
                  </>
                )}
              </button>
            </div>
          )}

          {error && (
            <div className="alert alert-danger" style={{ marginTop: 14 }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}
        </form>
      </section>

      {/* Three Capability Overview Cards */}
      <section className="grid-3">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 8 }}>
            <Link2 size={18} />
            URL Threat Screening
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--color-secondary)' }}>
            Normalizes URLs, checks lookalike/punycode domains, IP hosts, DNS/TLS health, redirect
            hops, and Safe Browsing feeds with source provenance.
          </p>
        </div>
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 8 }}>
            <ImageIcon size={18} />
            OCR &amp; QR Code Inspection
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--color-secondary)' }}>
            Uses Pillow, OpenCV, and Tesseract OCR to extract text, decode QR payloads, and detect
            urgency or payment lures in screenshots.
          </p>
        </div>
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 8 }}>
            <CheckCircle2 size={18} />
            Transparent Outcomes
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--color-secondary)' }}>
            Separates <strong>Suspicious</strong>, <strong>Low Risk</strong>, and{' '}
            <strong>Insufficient Information</strong> so unavailable checks are never disguised as
            safety.
          </p>
        </div>
      </section>

      <div className="alert alert-info">
        <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Privacy &amp; Limitations:</strong> Uploaded media files are deleted immediately
          after extraction. RiskLens provides rule-based decision support—not universal image
          authenticity certification, deepfake detection, or exhaustive malware analysis.
        </span>
      </div>
    </div>
  );
}
