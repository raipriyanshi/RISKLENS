import React, { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';

export function DropZone({
  accept,
  allowedExtensions,
  maxSizeMb,
  title,
  subtitle,
  buttonLabel = 'Browse File',
  onFileSelected,
  onError,
  icon: Icon = UploadCloud,
}) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);

  function validateFile(file) {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (allowedExtensions?.length && !allowedExtensions.includes(ext)) {
      onError?.(
        `Unsupported format ".${ext || 'unknown'}". Supported formats: ${allowedExtensions
          .map((e) => e.toUpperCase())
          .join(', ')}.`
      );
      return;
    }
    if (maxSizeMb && file.size > maxSizeMb * 1024 * 1024) {
      onError?.(`File exceeds the maximum allowed size of ${maxSizeMb} MB.`);
      return;
    }
    onError?.('');
    onFileSelected(file);
  }

  return (
    <div
      className={`dropzone ${dragActive ? 'drag-active' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        validateFile(e.dataTransfer?.files?.[0]);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{ display: 'none' }}
        onChange={(e) => {
          validateFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <div className="dropzone-icon">
        <Icon size={21} />
      </div>
      <div style={{ fontWeight: 600, color: 'var(--color-primary)', marginBottom: 4 }}>
        {title}
      </div>
      <div style={{ fontSize: '0.85rem', color: 'var(--color-secondary)', marginBottom: 14 }}>
        {subtitle}
      </div>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
      >
        {buttonLabel}
      </button>
    </div>
  );
}
