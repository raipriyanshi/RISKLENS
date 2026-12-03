import React, { useState } from 'react';
import { MessageSquare, Send, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('rule_suggestion');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await api.submitFeedback({ name, email, category, message });
      setSuccess(res.message || 'Feedback saved successfully.');
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err.message || 'Unable to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Contact &amp; Feedback</h1>
          <p className="page-subtitle">
            Report false positives, suggest new phishing rules, or share usability feedback.
          </p>
        </div>
      </div>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 14 }}>
          <MessageSquare size={18} />
          Submit Feedback
        </h2>

        {success && (
          <div className="alert alert-success" style={{ marginBottom: 14 }}>
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}
        {error && (
          <div className="alert alert-danger" style={{ marginBottom: 14 }}>
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid-2">
            <div className="form-group">
              <label htmlFor="fb-name" className="form-label">
                Name
              </label>
              <input
                id="fb-name"
                className="form-input"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="fb-email" className="form-label">
                Email
              </label>
              <input
                id="fb-email"
                type="email"
                className="form-input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="fb-cat" className="form-label">
              Category
            </label>
            <select
              id="fb-cat"
              className="form-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="rule_suggestion">New Rule Suggestion</option>
              <option value="false_positive">False Positive / False Negative</option>
              <option value="ui_feedback">Usability Feedback</option>
              <option value="general">General Inquiry</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="fb-msg" className="form-label">
              Message
            </label>
            <textarea
              id="fb-msg"
              rows={4}
              className="form-textarea"
              required
              minLength={5}
              placeholder="Describe the URL/media behavior or rule suggestion..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Send size={15} />
            {submitting ? 'Sending...' : 'Send Feedback'}
          </button>
        </form>
      </section>
    </div>
  );
}
