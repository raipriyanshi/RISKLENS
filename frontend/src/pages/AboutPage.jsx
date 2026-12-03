import React from 'react';
import { Shield, AlertTriangle, Lock, ArrowRight } from 'lucide-react';

const STEPS = [
  { num: '1. Submit', text: 'Enter a URL or upload a screenshot or short video.' },
  { num: '2. Extract', text: 'Run URL/DNS/TLS checks, OpenCV + Tesseract OCR, or FFmpeg frame sampling.' },
  { num: '3. Normalize', text: 'Store observable indicators in a shared evidence schema with source provenance.' },
  { num: '4. Evaluate', text: 'Apply versioned YAML/JSON rules and separate missing checks from clean results.' },
  { num: '5. Report', text: 'Explain every triggered rule in plain language for human review.' },
];

export function AboutPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">About &amp; How RiskLens Works</h1>
          <p className="page-subtitle">
            Explainable, rule-based phishing and scam screening built as a transparent decision-support system.
          </p>
        </div>
      </div>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 14 }}>
          <Shield size={18} />
          Detection Pipeline
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
          {STEPS.map((s) => (
            <div
              key={s.num}
              style={{
                padding: 14,
                border: '1px solid var(--color-border)',
                borderRadius: 8,
                backgroundColor: 'var(--bg-page)',
              }}
            >
              <div style={{ fontWeight: 700, color: 'var(--color-primary)', marginBottom: 4 }}>
                {s.num}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--color-secondary)' }}>{s.text}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 12 }}>
          How to Interpret Outcomes
        </h2>
        <div className="grid-3">
          <div className="alert alert-danger">
            <div>
              <strong>Suspicious:</strong> Rules matched phishing indicators (such as lookalike
              domains, threat feeds, urgency lures, or risky QR links). Do not trust without
              independent verification.
            </div>
          </div>
          <div className="alert alert-success">
            <div>
              <strong>Low Risk:</strong> Inspected checks completed and triggered no rules. Still
              treat unfamiliar requests cautiously—Low Risk is not a guarantee of safety.
            </div>
          </div>
          <div className="alert alert-info">
            <div>
              <strong>Insufficient Information:</strong> Key checks (like OCR text extraction, DNS,
              TLS, or Safe Browsing) failed or were unavailable. Incomplete checks never count as
              proof of safety.
            </div>
          </div>
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            <AlertTriangle size={18} color="#D99A24" />
            Important Limitations
          </h2>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <li>Performs rule-based screening—not universal image-authenticity certification.</li>
            <li>Does not provide comprehensive deepfake detection or guaranteed voice-clone identification.</li>
            <li>Does not perform exhaustive binary or sandbox malware analysis.</li>
            <li>Cannot definitively verify every factual claim or off-screen context.</li>
            <li>Designed strictly as a decision-support tool, not a replacement for human or expert review.</li>
          </ul>
        </section>

        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            <Lock size={18} />
            Privacy &amp; Data Handling
          </h2>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <li>Uploaded image and video files are processed in temporary storage and deleted immediately after feature extraction.</li>
            <li>Only structured screening reports, evidence metadata, and rule versions are saved in SQLite.</li>
            <li>Users can delete any report and its associated findings from the History or Report page at any time.</li>
            <li>API keys and administrator credentials are stored via environment variables and masked in admin responses.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
