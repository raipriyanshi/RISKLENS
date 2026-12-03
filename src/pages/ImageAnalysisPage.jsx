import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, FileText, Image as ImageIcon, RefreshCw, Search, Trash2, UploadCloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { generateDemoImageFile, inspectImageFile } from '../engine/metadataParser';
import { analyzeImageSubmission } from '../engine/ruleEngine';
import { postBackendImageAnalysis } from '../services/apiClient';

export default function ImageAnalysisPage() {
  const { currentUser } = useAuth();
  const { ruleConfig, backendOnline, addAnalysis } = useApp();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const allowedFormats = ruleConfig.systemConfig?.allowedImageFormats || ['JPG', 'JPEG', 'PNG', 'WEBP'];
  const maxSizeMB = ruleConfig.systemConfig?.maxImageSizeMB || 10;

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [metadata, setMetadata] = useState(null);
  const [ocrText, setOcrText] = useState('');
  const [isDemoSample, setIsDemoSample] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSelectedFile = async (selectedFile, presetText = '', demoFlag = false) => {
    setError('');
    if (!selectedFile) return;

    const ext = selectedFile.name.split('.').pop()?.toUpperCase() || '';
    if (!allowedFormats.includes(ext)) {
      setError(`Unsupported format ".${ext || 'unknown'}". Allowed formats: ${allowedFormats.join(', ')}.`);
      return;
    }

    const maxBytes = maxSizeMB * 1024 * 1024;
    if (selectedFile.size > maxBytes) {
      setError(`File exceeds maximum allowed size of ${maxSizeMB} MB.`);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(selectedFile);
    setFile(selectedFile);
    setPreviewUrl(url);
    setOcrText(presetText);
    setIsDemoSample(demoFlag);

    const inspected = await inspectImageFile(selectedFile);
    setMetadata(inspected);
  };

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    setMetadata(null);
    setOcrText('');
    setIsDemoSample(false);
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleLoadSample = async (sampleType) => {
    const { file: sampleFile, demoExtractedText } = await generateDemoImageFile(sampleType);
    await handleSelectedFile(sampleFile, demoExtractedText, true);
  };

  const handleAnalyze = async () => {
    if (!file || !metadata) {
      setError('Please upload an image file before running analysis.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 500));

      let record = null;
      if (backendOnline && ruleConfig.systemConfig?.preferBackend) {
        try {
          record = await postBackendImageAnalysis(ruleConfig.systemConfig.backendUrl, file, ocrText);
        } catch {
          record = null;
        }
      }

      if (!record) {
        record = analyzeImageSubmission(
          {
            metadata,
            extractedText: ocrText,
            isDemoSample,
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
          <h1 className="page-title">Image Analysis</h1>
          <p className="page-desc">
            Upload a screenshot or image to inspect binary file signatures, EXIF/PNG metadata, visual profile, visible
            text, embedded URLs, contact emails, and brand impersonation rules.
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
        {/* Left: Upload & Preview */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Upload Image or Screenshot</h2>
              <p className="card-subtitle">
                Supported: {allowedFormats.join(', ')} · Max {maxSizeMB} MB
              </p>
            </div>
            <ImageIcon size={18} style={{ color: 'var(--text-muted)' }} />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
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
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Drag &amp; drop an image here</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 14 }}>
                or browse files from your device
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
              <div
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  overflow: 'hidden',
                  background: '#0f172a',
                  marginBottom: 12,
                }}
              >
                <img
                  src={previewUrl}
                  alt="Uploaded preview"
                  style={{ width: '100%', maxHeight: 280, objectFit: 'contain', display: 'block' }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <div style={{ fontSize: 13 }}>
                  <strong>{file.name}</strong>{' '}
                  <span style={{ color: 'var(--text-muted)' }}>({metadata?.fileSizeLabel})</span>
                  {isDemoSample && (
                    <span className="chip" style={{ marginLeft: 8 }}>
                      Demo Sample
                    </span>
                  )}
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
            </div>
          )}

          {/* Demo Sample Loader */}
          <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>
              DEMONSTRATION SAMPLE IMAGES
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleLoadSample('bank_kyc')}>
                Sample: Fake Bank KYC
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleLoadSample('prize_scam')}>
                Sample: Fake Prize Offer
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleLoadSample('benign_receipt')}>
                Sample: Benign Security Notice
              </button>
            </div>
          </div>
        </div>

        {/* Right: Metadata + OCR Text + Analyze Trigger */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Inspection &amp; Text Evidence</h2>
              <p className="card-subtitle">
                {backendOnline
                  ? 'FastAPI + Tesseract OCR available for server-side text extraction'
                  : 'Client-side binary metadata inspector active (Tesseract OCR backend offline)'}
              </p>
            </div>
            <FileText size={18} style={{ color: 'var(--text-muted)' }} />
          </div>

          {metadata ? (
            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                padding: '12px 14px',
                marginBottom: 16,
                fontSize: 12.5,
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Extracted File &amp; Visual Metadata</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Signature:</span>{' '}
                  <span className="mono">{metadata.magicSignature?.detected}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Dimensions:</span>{' '}
                  <span className="mono">{metadata.dimensions}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Layout:</span>{' '}
                  {metadata.visualIndicators?.aspectHint}
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>EXIF / Origin:</span>{' '}
                  {metadata.hasOriginExif ? 'Present' : 'Unavailable / None'}
                </div>
              </div>
            </div>
          ) : (
            <div className="alert alert-info">
              <span>Upload an image or load a demonstration sample on the left to inspect metadata and run rules.</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="img-ocr-text">
              Visible / OCR Extracted Text {backendOnline ? '(Optional override)' : '(Enter observed text if OCR backend is offline)'}
            </label>
            <textarea
              id="img-ocr-text"
              rows={5}
              className="form-textarea"
              placeholder="When the FastAPI + Tesseract backend is offline, you may paste visible text from the screenshot here, or leave blank to evaluate with Insufficient Information status."
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={!file || loading}
            onClick={handleAnalyze}
          >
            {loading ? (
              <>
                <span className="spinner" />
                <span>Analyzing Image &amp; Evaluating Rules...</span>
              </>
            ) : (
              <>
                <Search size={15} />
                <span>Analyze Image</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
