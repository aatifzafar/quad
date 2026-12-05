import { useMemo, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  PhoneCall,
  Play,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import type {
  AgentId,
  AgentTimelineItem,
  ConsolidatedReport,
  EvidenceEntity,
  InvestigateRequest,
} from '../../shared/types';
import { exportReportToPdf } from '../lib/pdfExport';
import { AgentDebatePanel } from './AgentDebatePanel';
import { RelationshipGraph } from './RelationshipGraph';

interface CaseWorkspaceProps {
  initialDraft: InvestigateRequest;
  report: ConsolidatedReport | null;
  timeline: AgentTimelineItem[];
  isRunning: boolean;
  error: string | null;
  onRunInvestigation: (req: InvestigateRequest) => void;
  onBackToDashboard: () => void;
}

const ALLOWED_FILE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export function CaseWorkspace({
  initialDraft,
  report,
  timeline,
  isRunning,
  error,
  onRunInvestigation,
  onBackToDashboard,
}: CaseWorkspaceProps) {
  const [title, setTitle] = useState(initialDraft.title || 'Custom Fraud Investigation');
  const [sourceType, setSourceType] = useState(
    initialDraft.sourceType || 'WhatsApp / SMS / Call Transcript'
  );
  const [text, setText] = useState(initialDraft.text || '');
  const [moneyTransferred, setMoneyTransferred] = useState(
    Boolean(initialDraft.moneyTransferred)
  );
  const [imageBase64, setImageBase64] = useState<string | undefined>(initialDraft.imageBase64);
  const [imageName, setImageName] = useState<string | undefined>(initialDraft.imageName);
  const [fileError, setFileError] = useState<string | null>(null);
  const [activeAgentTab, setActiveAgentTab] = useState<AgentId>('evidence');
  const [entityFilter, setEntityFilter] = useState<'all' | EvidenceEntity['type']>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const completedAgents = timeline.filter(
    (t) => t.status === 'Completed' || t.status === 'Needs review'
  ).length;

  const filteredEntities = useMemo(() => {
    if (!report) return [];
    if (entityFilter === 'all') return report.evidence.entities;
    return report.evidence.entities.filter((e) => e.type === entityFilter);
  }, [report, entityFilter]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_FILE_TYPES.has(file.type)) {
      setFileError('Only JPEG, PNG, WebP, or GIF screenshots are allowed.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setFileError('Screenshot must be under 4 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageBase64(reader.result);
        setImageName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopy = (label: string, content: string) => {
    navigator.clipboard?.writeText(content);
    setCopiedId(label);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSubmit = () => {
    onRunInvestigation({
      caseId: initialDraft.caseId,
      title,
      sourceType,
      text,
      imageBase64,
      imageName,
      moneyTransferred,
      isSimulated: initialDraft.isSimulated,
    });
  };

  const riskRingColor =
    report?.riskLevel === 'CRITICAL' || report?.riskLevel === 'HIGH'
      ? '#DC2626'
      : report?.riskLevel === 'MEDIUM'
        ? '#D97706'
        : '#16A34A';

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Command Center
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">{report?.title || title}</h2>
              {(report?.isSimulated || initialDraft.isSimulated) && (
                <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  SIMULATED CASE
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Case ID: {report?.caseId || initialDraft.caseId || 'Pending'}
            </p>
          </div>
        </div>

        {report && (
          <button
            type="button"
            onClick={() => exportReportToPdf(report)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export PDF Report
          </button>
        )}
      </div>

      {/* 3-Column Investigation Workspace */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* LEFT: Evidence Upload, Timeline & Inventory */}
        <div className="space-y-4 xl:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              1. Evidence Intake
            </h3>

            <div className="mt-3 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Case Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Source Channel</label>
                <input
                  type="text"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="font-semibold text-slate-700">
                    Suspicious Text / Transcript / URL
                  </label>
                  <span className="text-[10px] tabular-nums text-slate-400">
                    {text.length} / 15,000
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Paste WhatsApp chat, SMS, call transcript, or suspicious URL..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Screenshot Evidence (Optional, &lt; 4 MB)
                </label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-slate-600 hover:border-slate-500">
                  <Upload className="h-4 w-4 text-slate-500" />
                  <span>{imageName || 'Upload JPEG / PNG / WebP'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {fileError && <p className="mt-1 text-red-600">{fileError}</p>}

                {imageBase64 && (
                  <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="truncate text-[11px] text-slate-600">{imageName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setImageBase64(undefined);
                          setImageName(undefined);
                        }}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-red-600 hover:bg-red-50"
                      >
                        <X className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                    <img
                      src={imageBase64}
                      alt="Uploaded screenshot preview"
                      className="max-h-36 w-full rounded object-contain"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-slate-700">
                <input
                  type="checkbox"
                  checked={moneyTransferred}
                  onChange={(e) => setMoneyTransferred(e.target.checked)}
                  className="h-4 w-4 accent-slate-900"
                />
                <span>Money has already been transferred</span>
              </label>

              <button
                type="button"
                disabled={isRunning}
                onClick={handleSubmit}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60"
              >
                {isRunning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Orchestrating 5 Agents...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Run Multi-Agent Investigation
                  </>
                )}
              </button>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-700">
                  {error}
                </div>
              )}
            </div>
          </div>

          {/* Animated Agent Execution Timeline */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                2. Orchestrator Timeline
              </h3>
              <span className="text-xs font-bold tabular-nums text-slate-700">
                {completedAgents} / 5 Done
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-slate-900 transition-all duration-300"
                style={{ width: `${(completedAgents / 5) * 100}%` }}
              />
            </div>

            <div className="mt-3 space-y-2">
              {timeline.map((item) => (
                <div
                  key={item.agentId}
                  className={`rounded-lg border p-2.5 text-xs transition ${
                    item.status === 'Analysing'
                      ? 'border-blue-300 bg-blue-50/50'
                      : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{item.agentName}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.status === 'Completed'
                          ? 'bg-emerald-100 text-emerald-700'
                          : item.status === 'Analysing'
                            ? 'bg-blue-100 text-blue-700'
                            : item.status === 'Needs review'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {item.status === 'Analysing' && <Loader2 className="h-3 w-3 animate-spin" />}
                      {item.status === 'Completed' && <CheckCircle2 className="h-3 w-3" />}
                      {item.status === 'Needs review' && <AlertTriangle className="h-3 w-3" />}
                      {item.status === 'Waiting' && <Clock className="h-3 w-3" />}
                      {item.status}
                      {item.durationMs !== undefined && ` (${item.durationMs}ms)`}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">{item.note || item.role}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Evidence Inventory */}
          {report && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                3. Evidence Inventory ({report.evidence.entities.length})
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(['all', 'phone', 'url', 'amount', 'organisation', 'threat'] as const).map(
                  (filterType) => (
                    <button
                      key={filterType}
                      type="button"
                      onClick={() => setEntityFilter(filterType)}
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        entityFilter === filterType
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {filterType}
                    </button>
                  )
                )}
              </div>

              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1 text-xs">
                {filteredEntities.length === 0 ? (
                  <p className="text-slate-400">No entities in this filter.</p>
                ) : (
                  filteredEntities.map((ent) => (
                    <div
                      key={ent.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase text-slate-700">{ent.type}</span>
                        <span className="text-[10px] text-slate-400">{ent.sourceRef}</span>
                      </div>
                      <p className="mt-0.5 break-all text-slate-900">{ent.value}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* CENTER: Interactive Relationship Graph & Agent Debate */}
        <div className="space-y-4 xl:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Relationship Intelligence Graph (Agent 03)
            </h3>
            {report ? (
              <div className="mt-3">
                <RelationshipGraph relationship={report.relationship} />
              </div>
            ) : (
              <div className="mt-4 flex h-[420px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-400">
                Run the multi-agent investigation to generate the interactive entity relationship
                graph.
              </div>
            )}
          </div>

          {report && <AgentDebatePanel debate={report.debate} />}
        </div>

        {/* RIGHT: Risk Gauge Verdict, 5 Agent Reports, Intervention */}
        <div className="space-y-4 xl:col-span-4">
          {report ? (
            <>
              {/* Final Verdict with Visual Risk Gauge */}
              <div
                className={`rounded-xl border-2 p-4 shadow-xs ${
                  report.riskLevel === 'CRITICAL' || report.riskLevel === 'HIGH'
                    ? 'border-red-300 bg-red-50/70'
                    : report.riskLevel === 'MEDIUM'
                      ? 'border-amber-300 bg-amber-50/70'
                      : 'border-emerald-300 bg-emerald-50/70'
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      <ShieldAlert className="h-4 w-4 text-red-600" />
                      Final Orchestrator Verdict
                    </span>
                    <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                      {report.verdictTitle}
                    </h3>
                  </div>

                  {/* Circular Risk Score Gauge */}
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                    <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                      <circle cx="32" cy="32" r="26" fill="none" stroke="#E2E8F0" strokeWidth="6" />
                      <circle
                        cx="32"
                        cy="32"
                        r="26"
                        fill="none"
                        stroke={riskRingColor}
                        strokeWidth="6"
                        strokeDasharray={`${(report.riskScore / 100) * 163.36} 163.36`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute text-sm font-black tabular-nums text-slate-900">
                      {report.riskScore}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {report.executiveSummary}
                </p>
              </div>

              {/* 5 Agent Reports Tabs */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Five Agent Reports
                </h3>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(
                    [
                      ['evidence', '01 Evidence'],
                      ['social_engineering', '02 Social Eng'],
                      ['relationship', '03 Relations'],
                      ['verification', '04 Verify'],
                      ['intervention', '05 Intervene'],
                    ] as Array<[AgentId, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveAgentTab(id)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        activeAgentTab === id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
                  {activeAgentTab === 'evidence' && (
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-900">{report.evidence.summary}</p>
                      <p>Phones: {report.evidence.phoneNumbers.join(', ') || 'None'}</p>
                      <p>URLs: {report.evidence.urls.join(', ') || 'None'}</p>
                      <p>Amounts: {report.evidence.monetaryAmounts.join(', ') || 'None'}</p>
                      <p>
                        Organisations: {report.evidence.organisationsAndClaims.join(', ') || 'None'}
                      </p>
                      {report.evidence.imageObservations && (
                        <p className="text-slate-500">{report.evidence.imageObservations}</p>
                      )}
                    </div>
                  )}

                  {activeAgentTab === 'social_engineering' && (
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-900">
                        Manipulation Score: {report.socialEngineering.overallManipulationScore}/100
                      </p>
                      {report.socialEngineering.tactics.map((t, i) => (
                        <div key={i} className="rounded border border-slate-200 bg-white p-2">
                          <span className="font-bold text-red-600">
                            {t.tactic} ({t.severity})
                          </span>
                          <p className="mt-0.5 text-slate-700">{t.whySuspicious}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">{t.evidenceQuote}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeAgentTab === 'relationship' && (
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-900">{report.relationship.summary}</p>
                      <ul className="space-y-1">
                        {report.relationship.edges.map((edge) => (
                          <li key={edge.id}>
                            • {edge.label} [{edge.relationshipKind}] — {edge.evidenceRef}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeAgentTab === 'verification' && (
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-900">{report.verification.summary}</p>
                      {report.verification.claims.map((c, i) => (
                        <div key={i} className="rounded border border-slate-200 bg-white p-2">
                          <span
                            className={`font-bold ${
                              c.status === 'Contradicted by evidence'
                                ? 'text-red-600'
                                : c.status === 'Supported by evidence'
                                  ? 'text-emerald-600'
                                  : 'text-amber-600'
                            }`}
                          >
                            [{c.status}]
                          </span>{' '}
                          <span className="font-semibold">{c.claim}</span>
                          <p className="mt-1 text-slate-700">{c.actionLegitimacy}</p>
                          <p className="mt-1 text-[11px] text-slate-500">
                            How to verify: {c.howVictimCanVerify}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeAgentTab === 'intervention' && (
                    <div className="space-y-2.5">
                      <p className="font-semibold text-slate-900">
                        {report.intervention.reportingChannels.primaryChannelNote}
                      </p>
                      <div>
                        <p className="font-semibold text-slate-900">Say this to them:</p>
                        <p className="mt-1 rounded border border-slate-200 bg-white p-2 italic text-slate-800">
                          "{report.intervention.whatToSay}"
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">Immediate Steps:</p>
                        <ul className="mt-1 space-y-1 text-slate-700">
                          {report.intervention.immediateSafetyInstructions.map((s, i) => (
                            <li key={i}>
                              {i + 1}. {s}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-red-700">Actions to Avoid:</p>
                        <ul className="mt-1 space-y-1 text-slate-700">
                          {report.intervention.actionsToAvoid.map((a, i) => (
                            <li key={i}>• {a}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-emerald-700">Banking Protection:</p>
                        <ul className="mt-1 space-y-1 text-slate-700">
                          {report.intervention.bankingProtectionSteps.map((b, i) => (
                            <li key={i}>• {b}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Indian Reporting & Victim Protection Actions */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Victim Protection &amp; Indian Reporting Channels
                </h3>

                {report.intervention.reportingChannels.call1930Recommended ? (
                  <a
                    href="tel:1930"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-red-500"
                  >
                    <PhoneCall className="h-4 w-4" />
                    Call 1930 Immediately (Money Transferred)
                  </a>
                ) : (
                  <a
                    href={report.intervention.reportingChannels.chakshuUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-slate-800"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Report Fraud Number on Chakshu
                  </a>
                )}

                <a
                  href={report.intervention.reportingChannels.cybercrimeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                  Report at cybercrime.gov.in
                </a>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('family', report.intervention.familyNotificationMessage)
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    {copiedId === 'family' ? 'Copied!' : 'Copy Family Alert'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('incident', report.intervention.structuredIncidentReport)
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    {copiedId === 'incident' ? 'Copied!' : 'Copy Incident Report'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
              Submit evidence on the left to view the five agent reports, debate reasoning trail,
              and victim protection plan.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
