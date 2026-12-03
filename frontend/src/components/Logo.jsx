import React from 'react';

export function Logo({ size = 28 }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M18 3L5 8.5V17.2C5 25.1 10.55 31.85 18 33.5C25.45 31.85 31 25.1 31 17.2V8.5L18 3Z"
          fill="#172B4D"
        />
        <circle cx="17" cy="17" r="5.5" stroke="#FFFFFF" strokeWidth="2.2" />
        <path
          d="M21.2 21.2L24.5 24.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span className="brand-name">RiskLens</span>
    </span>
  );
}
