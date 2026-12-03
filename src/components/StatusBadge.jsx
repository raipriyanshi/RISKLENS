import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';

export function ClassificationBadge({ classification, label }) {
  const iconMap = {
    low_risk: <CheckCircle2 size={13} />,
    suspicious: <ShieldAlert size={13} />,
    insufficient: <AlertTriangle size={13} />,
  };
  const fallbackLabel = {
    low_risk: 'Low Risk',
    suspicious: 'Suspicious',
    insufficient: 'Insufficient Information',
  };

  return (
    <span className={`status-badge status-${classification}`}>
      {iconMap[classification]}
      {label || fallbackLabel[classification] || classification}
    </span>
  );
}

export function CheckStatusBadge({ status }) {
  const text = status === 'detected' ? 'Indicator Detected' : status === 'passed' ? 'Passed' : 'Unavailable';
  return (
    <span className={`status-badge status-${status}`}>
      <span className="status-dot" />
      {text}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const norm = (severity || 'Low').toLowerCase();
  return <span className={`severity-badge severity-${norm}`}>{severity || 'Low'}</span>;
}
