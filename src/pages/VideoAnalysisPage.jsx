import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Film, Info, RefreshCw, Search, Trash2, UploadCloud, Video as VideoIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { inspectAndSampleVideo } from '../engine/metadataParser';
import { analyzeVideoSubmission } from '../engine/ruleEngine';
import { postBackendVideoAnalysis } from '../services/apiClient';

export default function VideoAnalysisPage() {
  const { currentUser } = useAuth();
  const { ruleConfig, backendOnline, addAnalysis } = useApp();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const allowedFormats = ruleConfig.systemConfig?.allowedVideoFormats || ['MP4', 'MOV', 'AVI'];
  const maxSizeMB = ruleConfig.systemConfig?.maxVideoSizeMB || 50;
  const maxDurationSec = ruleConfig.systemConfig?.maxVideoDurationSec || 180;

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [videoMeta, setVideoMeta] = useState(null);
  const [frameTextNotes, setFrameTextNotes] = useState('');
  const [speechTranscript, setSpeechTranscript] = useState('');
  const [dragging, setDragging] = useState(false);
  const [sampling, setSampling] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSelectedFile = async (selectedFile) => {
    setError('');
    if (!selectedFile) return;

    const ext = selectedFile.name.split('.').pop()?.toUpperCase() || '';
    if (!allowedFormats.includes(ext)) {
      setError(`Unsupported video format ".${ext || 'unknown'}". Allowed formats: ${allowedFormats.join(', ')}.`);
      return;
    }

    const maxBytes = maxSizeMB * 1024 * 1024;
    if (selectedFile.size > maxBytes) {
      setError(`Video file exceeds maximum limit of ${maxSizeMB} MB.`);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(selectedFile);
    setFile(selectedFile);
    setPreviewUrl(url);
    setSampling(true);

    const inspected = await inspectAndSampleVideo(selectedFile, 4);
    setSampling(false);

    if (inspected.durationSec > maxDurationSec) {
      setError(`Video duration (${inspected.durationSec}s) exceeds configured limit of ${maxDurationSec}s.`);
      URL.revokeObjectURL(url);
      setFile(null);
      setPreviewUrl('');
      setVideoMeta(null);
      return;
    }

    setVideoMeta(inspected);
  };

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    setVideoMeta(null);
    setFrameTextNotes('');
    setSpeechTranscript('');
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAnalyze = async () => {
    if (!file || !videoMeta) {
      setError('Please upload a video file first.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 550));

      let record = null;
      if (backendOnline && ruleConfig.systemConfig?.preferBackend) {
        try {
          record = await postBackendVideoAnalysis(
            ruleConfig.systemConfig.backendUrl,
            file,
            frameTextNotes,
            speechTranscript
          );
        } catch {
          record = null;
        }
      }

      if (!record) {
        record = analyzeVideoSubmission(
          {
            metadata: videoMeta,
            frameTextNotes,
            speechTranscript,
            isDemoSample: false,
            submittedBy: currentUser?.fullName || 'Analyst',
          },
          ruleConfig
        );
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
          <h1 className="page-title">Video Analysis</h1>
          <p className="page-desc">
            Sample keyframes from uploaded video clips, inspect visible frame text, embedded links, contact info, and
            promotional lure rules.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Upload Video Clip</h2>
              <p className="card-subtitle">
                Supported: {allowedFormats.join(', ')} · Max {maxSizeMB} MB · Max {maxDurationSec}s
              </p>
            </div>
            <VideoIcon size={18} style={{ color: 'var(--text-muted)' }} />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,.mov,.avi,video/mp4,video/quicktime,video/x-msvideo"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.[0]) handleSelectedFile(e.target.files[0]);
            }}
          />

          {!file ? (
            <div
              className={`dropzone ${dragging ? 'dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (e.dataTransfer.files?.[0]) handleSelectedFile(e.dataTransfer.files[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
            >
              <UploadCloud size={34} style={{ color: 'var(--navy-text)', marginBottom: 10 }} />
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Drag &amp; drop a video clip here</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 14 }}>
                or browse MP4, MOV, or AVI files
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
              >
                Browse Files
              </button>
            </div>
          ) : (
            <div>
              <video
                src={previewUrl}
                controls
                style={{
                  width: '100%',
                  maxHeight: 260,
                  borderRadius: 'var(--radius-sm)',
                  background: '#0f172a',
                  marginBottom: 12,
                }}
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ fontSize: 13 }}>
                  <strong>{file.name}</strong>{' '}
                  <span style={{ color: 'var(--text-muted)' }}>
                    ({videoMeta?.fileSizeLabel || 'Inspecting...'})
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <RefreshCw size={13} />
                    <span>Replace</span>
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={handleClear}>
                    <Trash2 size={13} />
                    <span>Remove</span>
                  </button>
                </div>
              </div>

              {sampling && (
                <div className="alert alert-info" style={{ marginTop: 12 }}>
                  <span className="spinner" />
                  <span>Sampling video keyframes...</span>
                </div>
              )}

              {videoMeta?.frames?.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>
                    Sampled Keyframes ({videoMeta.frames.length})
                  </div>
                  <div className="frame-grid">
                    {videoMeta.frames.map((frame) => (
                      <div key={frame.index} className="frame-card">
                        <img src={frame.dataUrl} alt={`Frame at ${frame.timestampLabel}`} />
                        <div className="frame-card-body">
                          Frame #{frame.index} · <span className="mono">{frame.timestampLabel}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Frame OCR &amp; Audio Indicators</h2>
              <p className="card-subtitle">
                {backendOnline
                  ? 'FastAPI + FFmpeg/Tesseract pipeline connected'
                  : 'Frame sampling active locally (server OCR & speech-to-text offline)'}
              </p>
            </div>
            <Film size={18} style={{ color: 'var(--text-muted)' }} />
          </div>

          {videoMeta && (
            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                padding: '12px 14px',
                marginBottom: 14,
                fontSize: 12.5,
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Container:</span>{' '}
                  <span className="mono">{videoMeta.magicSignature?.detected}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Duration:</span>{' '}
                  <span className="mono">{videoMeta.durationSec}s</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Resolution:</span>{' '}
                  <span className="mono">{videoMeta.resolution}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Sampled Frames:</span>{' '}
                  <span className="mono">{videoMeta.frames?.length || 0}</span>
                </div>
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="vid-frame-text">
              Visible Text / Links Observed in Frames (Optional)
            </label>
            <textarea
              id="vid-frame-text"
              rows={3}
              className="form-textarea"
              placeholder="Paste any URLs, phone numbers, or promotional overlay text seen in the sampled frames..."
              value={frameTextNotes}
              onChange={(e) => setFrameTextNotes(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="vid-transcript">
              Audio / Speech-to-Text Transcript (Optional)
            </label>
            <textarea
              id="vid-transcript"
              rows={3}
              className="form-textarea"
              placeholder="Optional spoken claims or transcript text for rule evaluation..."
              value={speechTranscript}
              onChange={(e) => setSpeechTranscript(e.target.value)}
            />
          </div>

          <div className="alert alert-warning" style={{ fontSize: 12 }}>
            <Info size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Scope notice: RISKLENS applies deterministic rule-based text, link, and metadata checks. It does not claim
              AI-based deepfake face or voice synthesis detection.
            </span>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={!file || sampling || loading}
            onClick={handleAnalyze}
          >
            {loading ? (
              <>
                <span className="spinner" />
                <span>Analyzing Video Frames &amp; Rules...</span>
              </>
            ) : (
              <>
                <Search size={15} />
                <span>Analyze Video</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
