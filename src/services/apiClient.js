/**
 * FastAPI Backend Integration Client.
 * Connects to FastAPI endpoints when available and reports backend status honestly.
 */

export async function checkBackendHealth(backendUrl) {
  const base = (backendUrl || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(`${base}/api/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { online: false };
    const data = await res.json();
    return { online: true, info: data };
  } catch {
    clearTimeout(timer);
    return { online: false };
  }
}

export async function postBackendUrlAnalysis(backendUrl, url, config) {
  const base = (backendUrl || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const res = await fetch(`${base}/api/analyze/url`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url,
      trusted_domains: config.trustedDomains,
      blacklist_domains: config.blacklistDomains,
      suspicious_keywords: config.suspiciousKeywords,
      rules: config.rules,
    }),
  });
  if (!res.ok) throw new Error('Backend URL analysis request failed');
  return res.json();
}

export async function postBackendImageAnalysis(backendUrl, file, supplementalText) {
  const base = (backendUrl || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const formData = new FormData();
  formData.append('file', file);
  if (supplementalText) formData.append('supplemental_text', supplementalText);
  const res = await fetch(`${base}/api/analyze/image`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Backend image analysis request failed');
  return res.json();
}

export async function postBackendVideoAnalysis(backendUrl, file, frameNotes, transcript) {
  const base = (backendUrl || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const formData = new FormData();
  formData.append('file', file);
  if (frameNotes) formData.append('frame_notes', frameNotes);
  if (transcript) formData.append('transcript', transcript);
  const res = await fetch(`${base}/api/analyze/video`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Backend video analysis request failed');
  return res.json();
}
