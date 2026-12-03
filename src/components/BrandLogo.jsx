import React from 'react';
import { Shield } from 'lucide-react';

export default function BrandLogo({ size = 34, showSubtitle = false }) {
  return (
    <span className="brand-link">
      <span className="brand-mark" style={{ width: size, height: size }}>
        <Shield size={Math.round(size * 0.56)} strokeWidth={2.2} />
      </span>
      <span className="brand-text">
        <span className="brand-name">RISKLENS</span>
        {showSubtitle && <span className="brand-sub">Rule-Based Phishing Detection</span>}
      </span>
    </span>
  );
}
