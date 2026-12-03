import { jsPDF } from 'jspdf';

export function exportAnalysisReportPdf(report) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed = 40) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const addSectionTitle = (title) => {
    ensureSpace(34);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(30, 58, 95);
    doc.text(title, margin, y);
    y += 6;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addWrappedText = (text, fontSize = 10, color = [30, 41, 59], bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text || '—'), maxWidth);
    for (const line of lines) {
      ensureSpace(16);
      doc.text(line, margin, y);
      y += fontSize + 4;
    }
  };

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('RISKLENS — Rule-Based Phishing Detection Report', margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Report ID: ${report.id}   |   Generated: ${new Date().toLocaleString()}`, margin, 50);

  y = 92;

  // Classification Banner
  const bannerColors = {
    low_risk: [236, 253, 245],
    suspicious: [254, 242, 242],
    insufficient: [255, 251, 235],
  };
  const textColors = {
    low_risk: [22, 101, 52],
    suspicious: [153, 27, 27],
    insufficient: [146, 64, 14],
  };
  const bg = bannerColors[report.classification] || [241, 245, 249];
  const fg = textColors[report.classification] || [15, 23, 42];

  doc.setFillColor(...bg);
  doc.roundedRect(margin, y, maxWidth, 54, 6, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...fg);
  doc.text(`Final Assessment: ${report.classificationLabel.toUpperCase()}`, margin + 14, y + 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const summaryLines = doc.splitTextToSize(report.summaryMessage, maxWidth - 28);
  doc.text(summaryLines[0] || '', margin + 14, y + 40);
  y += 72;

  // Submission Information
  addSectionTitle('1. Basic Submission Information');
  addWrappedText(`Analysis ID: ${report.id}`);
  addWrappedText(`Input Type: ${report.inputType.toUpperCase()}`);
  addWrappedText(`Target / File / URL: ${report.targetName}`);
  addWrappedText(`Analyzed At: ${new Date(report.createdAt).toLocaleString()}`);
  addWrappedText(`Submitted By: ${report.submittedBy || 'Analyst'}${report.isDemoSample ? ' (Demonstration Sample)' : ''}`);

  // Extracted Text & Links
  addSectionTitle('2. Extracted Evidence (Text, Links & Contacts)');
  const ev = report.extractedEvidence || {};
  addWrappedText(`Extracted URLs: ${(ev.extractedUrls || []).length ? ev.extractedUrls.join(', ') : 'None'}`);
  addWrappedText(`Extracted Emails: ${(ev.extractedEmails || []).length ? ev.extractedEmails.join(', ') : 'None'}`);
  addWrappedText(`Matched Keywords: ${(ev.keywordsMatched || []).length ? ev.keywordsMatched.join(', ') : 'None'}`);
  if (ev.extractedText) {
    addWrappedText('Visible / Extracted Text:', 10, [15, 23, 42], true);
    addWrappedText(ev.extractedText, 9.5, [51, 65, 85]);
  }

  // Technical Indicators
  addSectionTitle('3. Technical Indicators');
  const tech = ev.technicalIndicators || {};
  const techEntries = Object.entries(tech);
  if (techEntries.length) {
    for (const [k, v] of techEntries) {
      addWrappedText(`${k}: ${v}`);
    }
  } else {
    addWrappedText('No technical indicators recorded.');
  }

  // Rules Triggered
  addSectionTitle(`4. Rules Triggered (${(report.rulesTriggered || []).length})`);
  if ((report.rulesTriggered || []).length === 0) {
    addWrappedText('No suspicious detection rules were triggered.');
  } else {
    for (const r of report.rulesTriggered) {
      addWrappedText(`[${r.severity}] ${r.ruleId} — ${r.ruleName}`, 10, [153, 27, 27], true);
      addWrappedText(`Evidence: ${r.evidence}`, 9.5, [51, 65, 85]);
    }
  }

  // Checks Completed
  addSectionTitle(`5. Verification Checks Completed (${(report.checksCompleted || []).length})`);
  for (const c of report.checksCompleted || []) {
    const tag = c.status === 'detected' ? '[TRIGGERED]' : '[PASSED]';
    addWrappedText(`${tag} ${c.name}: ${c.detail}`);
  }

  // Checks Unavailable
  addSectionTitle(`6. Incomplete / Unavailable Checks (${(report.checksUnavailable || []).length})`);
  if ((report.checksUnavailable || []).length === 0) {
    addWrappedText('All scheduled checks completed.');
  } else {
    for (const u of report.checksUnavailable) {
      addWrappedText(`[UNAVAILABLE] ${u.name}: ${u.detail}`, 9.5, [146, 64, 14]);
    }
  }

  // Footer Disclaimer
  ensureSpace(44);
  y += 10;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;
  addWrappedText(
    'Disclaimer: RISKLENS uses deterministic rule-based security checks without AI/ML classification. Absence of triggered indicators does not certify content as definitively genuine.',
    8.5,
    [100, 116, 139]
  );

  doc.save(`${report.id}-risklens-report.pdf`);
}
