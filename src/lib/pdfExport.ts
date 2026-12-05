import { jsPDF } from 'jspdf';
import type { ConsolidatedReport } from '../../shared/types';

export function exportReportToPdf(report: ConsolidatedReport): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const maxWidth = 507;
  let y = 50;

  const ensureSpace = (needed = 40) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 50;
    }
  };

  const addHeading = (title: string) => {
    ensureSpace(36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 18;
  };

  const addParagraph = (text: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    ensureSpace(lines.length * 14 + 8);
    doc.text(lines, margin, y);
    y += lines.length * 14 + 6;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(8, 15, 29);
  doc.text('OPERATION ZERO — FRAUD INVESTIGATION REPORT', margin, y);
  y += 22;

  addParagraph(
    `Case ID: ${report.caseId}  |  Risk: ${report.riskLevel} (${report.riskScore}/100)  |  Mode: ${report.isSimulated ? 'SIMULATED CASE' : 'LIVE INVESTIGATION'} (${report.engineMode})`,
    true
  );
  addParagraph(`Generated: ${new Date(report.createdAt).toLocaleString()}`);

  addHeading('1. Executive Summary & Risk Classification');
  addParagraph(report.executiveSummary);

  addHeading('2. Submitted Evidence');
  addParagraph(`Source: ${report.submittedEvidence.sourceType}`);
  addParagraph(report.submittedEvidence.text || '(Screenshot image submitted)');

  addHeading('3. Extracted Entities (Agent 01: Evidence Intelligence)');
  if (report.evidence.entities.length === 0) {
    addParagraph('No structured entities extracted.');
  } else {
    report.evidence.entities.slice(0, 15).forEach((e) => {
      addParagraph(`• [${e.type.toUpperCase()}] ${e.value} (${e.sourceRef})`);
    });
  }

  addHeading('4. Social Engineering Indicators (Agent 02)');
  if (report.socialEngineering.tactics.length === 0) {
    addParagraph('No overt manipulation tactics matched.');
  } else {
    report.socialEngineering.tactics.forEach((t) => {
      addParagraph(`• ${t.tactic} (${t.severity}): ${t.whySuspicious}`);
    });
  }

  addHeading('5. Relationship Graph Summary (Agent 03)');
  addParagraph(report.relationship.summary);

  addHeading('6. Verification & Unverified Claims (Agent 04)');
  report.verification.claims.forEach((c) => {
    addParagraph(`• [${c.status}] ${c.claim} — ${c.actionLegitimacy}`);
  });

  addHeading('7. Recommended Actions & Victim Protection (Agent 05)');
  addParagraph(report.intervention.reportingChannels.primaryChannelNote, true);
  report.intervention.immediateSafetyInstructions.forEach((step, idx) => {
    addParagraph(`${idx + 1}. ${step}`);
  });
  addParagraph(`Say this: "${report.intervention.whatToSay}"`, true);
  addParagraph(`Cybercrime Portal: ${report.intervention.reportingChannels.cybercrimeUrl}`);
  addParagraph(`Chakshu Portal: ${report.intervention.reportingChannels.chakshuUrl}`);

  doc.save(`${report.caseId}-operation-zero-report.pdf`);
}
