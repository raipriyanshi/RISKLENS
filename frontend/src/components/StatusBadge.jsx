import React from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  HelpCircle,
  CheckCircle2,
  XCircle,
  MinusCircle,
} from 'lucide-react';

export function AssessmentBadge({ assessment }) {
  if (assessment === 'Suspicious') {
    return (
      <span className="badge badge-danger">
        <ShieldAlert size={14} />
        Suspicious
      </span>
    );
  }
  if (assessment === 'Low Risk') {
    return (
      <span className="badge badge-success">
        <ShieldCheck size={14} />
        Low Risk
      </span>
    );
  }
  return (
    <span className="badge badge-insufficient">
      <HelpCircle size={14} />
      Insufficient Information
    </span>
  );
}

export function CheckStatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  if (s === 'passed') {
    return (
      <span className="badge badge-success">
        <CheckCircle2 size={13} />
        Passed
      </span>
    );
  }
  if (s === 'suspicious') {
    return (
      <span className="badge badge-danger">
        <ShieldAlert size={13} />
        Suspicious
      </span>
    );
  }
  if (s === 'failed') {
    return (
      <span className="badge badge-danger">
        <XCircle size={13} />
        Failed
      </span>
    );
  }
  return (
    <span className="badge badge-insufficient">
      <MinusCircle size={13} />
      {s === 'skipped' ? 'Skipped' : 'Unavailable'}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const s = (severity || 'low').toLowerCase();
  if (s === 'critical' || s === 'high') {
    return (
      <span className="badge badge-danger" style={{ textTransform: 'capitalize' }}>
        {s}
      </span>
    );
  }
  if (s === 'medium') {
    return (
      <span className="badge badge-warning" style={{ textTransform: 'capitalize' }}>
        {s}
      </span>
    );
  }
  return (
    <span className="badge badge-navy" style={{ textTransform: 'capitalize' }}>
      {s}
    </span>
  );
}
