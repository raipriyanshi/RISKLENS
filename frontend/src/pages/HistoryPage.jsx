import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { History, Search, Eye, Trash2, AlertTriangle, RefreshCw } from 'lucide-react';
import { AssessmentBadge, SeverityBadge } from '../components/StatusBadge';
import { api } from '../services/api';

export function HistoryPage() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [modality, setModality] = useState('all');
  const [assessment, setAssessment] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await api.getHistory({ modality, assessment, search });
      setItems(data);
    } catch (err) {
      setError(err.message || 'Unable to load history.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [modality, assessment]);

  async function handleDelete(id) {
    try {
      await api.deleteHistory(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message || 'Delete failed.');
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Submission History</h1>
          <p className="page-subtitle">
            Revisit previous explainable screening reports or delete saved entries for privacy.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : ''} />
          Refresh
        </button>
      </div>

      <section className="card card-compact">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: 12,
            alignItems: 'end',
          }}
        >
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="hist-search" className="form-label">
              Search ID, URL, or Filename
            </label>
            <input
              id="hist-search"
              className="form-input"
              placeholder="Search reports..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="hist-modality" className="form-label">
              Modality
            </label>
            <select
              id="hist-modality"
              className="form-select"
              value={modality}
              onChange={(e) => setModality(e.target.value)}
            >
              <option value="all">All Types</option>
              <option value="url">URL</option>
              <option value="image">Image</option>
              <option value="video">Video</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="hist-assessment" className="form-label">
              Assessment
            </label>
            <select
              id="hist-assessment"
              className="form-select"
              value={assessment}
              onChange={(e) => setAssessment(e.target.value)}
            >
              <option value="all">All Assessments</option>
              <option value="Suspicious">Suspicious</option>
              <option value="Low Risk">Low Risk</option>
              <option value="Insufficient Information">Insufficient Information</option>
            </select>
          </div>

          <button type="submit" className="btn btn-primary">
            <Search size={15} />
            Filter
          </button>
        </form>
      </section>

      {error && (
        <div className="alert alert-danger">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--color-border)' }}>
          <span className="card-title">
            <History size={17} />
            Saved Reports ({items.length})
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Report ID</th>
                <th>Type</th>
                <th>Target</th>
                <th>Assessment</th>
                <th>Severity</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--color-secondary)' }}>
                    {loading ? 'Loading saved history...' : 'No saved reports match your filters.'}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id}>
                    <td className="mono">{item.id}</td>
                    <td>
                      <span className="badge badge-navy" style={{ textTransform: 'uppercase' }}>
                        {item.input_type}
                      </span>
                    </td>
                    <td
                      className="mono"
                      style={{
                        maxWidth: 280,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={item.input_target}
                    >
                      {item.input_target}
                    </td>
                    <td>
                      <AssessmentBadge assessment={item.overall_assessment} />
                    </td>
                    <td>
                      <SeverityBadge severity={item.severity_level} />
                    </td>
                    <td style={{ color: 'var(--color-secondary)', whiteSpace: 'nowrap' }}>
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => navigate(`/report/${item.id}`)}
                        >
                          <Eye size={14} />
                          View
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => handleDelete(item.id)}
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
