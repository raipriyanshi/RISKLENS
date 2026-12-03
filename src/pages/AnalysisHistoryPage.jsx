import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { ClassificationBadge } from '../components/StatusBadge';

export default function AnalysisHistoryPage() {
  const { currentUser } = useAuth();
  const { analyses, deleteAnalysis } = useApp();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [resultFilter, setResultFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return analyses.filter((item) => {
      if (typeFilter !== 'all' && item.inputType !== typeFilter) return false;
      if (resultFilter !== 'all' && item.classification !== resultFilter) return false;
      if (q) {
        const hay = `${item.id} ${item.targetName} ${item.inputType} ${item.classificationLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [analyses, query, typeFilter, resultFilter]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analysis History</h1>
          <p className="page-desc">
            Search, filter, revisit, or remove past image, video, and URL detection reports.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <div className="input-wrap" style={{ flex: '1 1 260px' }}>
            <Search size={15} style={{ position: 'absolute', left: 11, color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: 34 }}
              placeholder="Search by analysis ID, filename, or URL..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {[
              { value: 'all', label: 'All Inputs' },
              { value: 'image', label: 'Image' },
              { value: 'video', label: 'Video' },
              { value: 'url', label: 'URL' },
            ].map((f) => (
              <button
                key={f.value}
                type="button"
                className={`btn btn-sm ${typeFilter === f.value ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTypeFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {[
              { value: 'all', label: 'All Results' },
              { value: 'low_risk', label: 'Low Risk' },
              { value: 'suspicious', label: 'Suspicious' },
              { value: 'insufficient', label: 'Insufficient Info' },
            ].map((f) => (
              <button
                key={f.value}
                type="button"
                className={`btn btn-sm ${resultFilter === f.value ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setResultFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        {filtered.length === 0 ? (
          <div style={{ padding: '32px 12px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No analysis records match your current search or filter criteria.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Analysis ID</th>
                  <th>File Name or URL</th>
                  <th>Input Type</th>
                  <th>Date &amp; Time</th>
                  <th>Final Result</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="mono" style={{ fontSize: 12 }}>
                      {item.id}
                    </td>
                    <td style={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.targetName}
                      {item.isDemoSample && (
                        <span className="chip" style={{ marginLeft: 8, fontSize: 11, padding: '1px 6px' }}>
                          Sample
                        </span>
                      )}
                    </td>
                    <td style={{ textTransform: 'uppercase', fontWeight: 600, fontSize: 12 }}>{item.inputType}</td>
                    <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <ClassificationBadge classification={item.classification} label={item.classificationLabel} />
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <Link to={`/results/${item.id}`} className="btn btn-secondary btn-sm">
                          <Eye size={13} />
                          <span>View Details</span>
                        </Link>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => deleteAnalysis(item.id, currentUser?.fullName || 'Analyst')}
                          aria-label={`Delete ${item.id}`}
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
