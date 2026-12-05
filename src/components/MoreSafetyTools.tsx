import { useState, type ChangeEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  History,
  Network,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { AgentTimelineItem, ConsolidatedReport } from '../../shared/types';
import { exportReportToPdf } from '../lib/pdfExport';
import { AgentDebatePanel } from './AgentDebatePanel';
import { RelationshipGraph } from './RelationshipGraph';

type ToolTab = 'history' | 'report' | 'evidence' | 'agents' | 'graph' | 'guide';

interface MoreSafetyToolsProps {
  history: ConsolidatedReport[];
  activeReport: ConsolidatedReport | null;
  timeline: AgentTimelineItem[];
  imageBase64?: string;
  imageName?: string;
  moneyTransferred: boolean;
  onImageChange: (dataUrl?: string, name?: string) => void;
  onMoneyTransferredChange: (val: boolean) => void;
  onCheckScreenshot: () => void;
  onOpenReport: (report: ConsolidatedReport) => void;
  onDeleteCase: (caseId: string) => void;
}

const ALLOWED_FILE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export function MoreSafetyTools({
  history,
  activeReport,
  timeline,
  imageBase64,
  imageName,
  moneyTransferred,
  onImageChange,
  onMoneyTransferredChange,
  onCheckScreenshot,
  onOpenReport,
  onDeleteCase,
}: MoreSafetyToolsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ToolTab>('history');
  const [fileError, setFileError] = useState<string | null>(null);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_FILE_TYPES.has(file.type)) {
      setFileError('Please choose a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setFileError('Image must be smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImageChange(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <section
      aria-label="More safety tools"
      className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="more-safety-tools-panel"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-[56px] w-full items-center justify-between px-5 py-4 text-left text-[18px] font-bold text-[#0F172A] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#F59E0B] rounded-2xl"
      >
        <span>More safety tools</span>
        {isOpen ? (
          <ChevronUp className="h-5 w-5 text-[#475569]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-5 w-5 text-[#475569]" aria-hidden="true" />
        )}
      </button>

      {isOpen && (
        <div
          id="more-safety-tools-panel"
          className="border-t border-[#E2E8F0] px-5 pb-6 pt-4 space-y-4"
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(
              [
                ['history', 'History', History],
                ['report', 'Full Report', FileText],
                ['evidence', 'Screenshot & Details', Upload],
                ['agents', '5 AI Agents', Users],
                ['graph', 'Entity Graph', Network],
                ['guide', 'Safety Guide', ShieldCheck],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[15px] font-semibold transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#F59E0B] ${
                  activeTab === id
                    ? 'border-[#0B3D91] bg-[#0B3D91] text-white'
                    : 'border-[#E2E8F0] bg-[#F4F6F9] text-[#0F172A] hover:bg-slate-200/70'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* 1. Investigation History */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              <h3 className="text-[18px] font-bold text-[#0F172A]">Past safety checks</h3>
              {history.length === 0 ? (
                <p className="text-[16px] text-[#475569]">
                  No past checks saved yet. Check a message or try a demo call above.
                </p>
              ) : (
                <ul className="space-y-2">
                  {history.map((item) => (
                    <li
                      key={item.caseId}
                      className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-[#F4F6F9] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-[16px] font-bold text-[#0F172A]">{item.title}</p>
                        <p className="text-[14px] text-[#475569]">
                          Risk: {item.riskScore}% • {new Date(item.createdAt).toLocaleString()}
                          {item.isSimulated ? ' • Simulated' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenReport(item)}
                          className="min-h-[48px] rounded-lg border border-[#0B3D91] bg-white px-3.5 py-2 text-[15px] font-bold text-[#0B3D91] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#F59E0B]"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCase(item.caseId)}
                          aria-label={`Delete ${item.title}`}
                          className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg border border-red-200 bg-white text-[#DC2626] hover:bg-red-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#F59E0B]"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* 2. Detailed AI Investigation Report + PDF */}
          {activeTab === 'report' && (
            <div className="space-y-3">
              {!activeReport ? (
                <p className="text-[16px] text-[#475569]">
                  Run a safety check first to view and download the full report.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[18px] font-bold text-[#0F172A]">
                      Case {activeReport.caseId}
                    </h3>
                    <button
                      type="button"
                      onClick={() => exportReportToPdf(activeReport)}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0B3D91] px-4 py-2 text-[16px] font-bold text-white hover:bg-[#082f70] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#F59E0B]"
                    >
                      <Download className="h-4 w-4" />
                      Download PDF Report
                    </button>
                  </div>
                  <p className="text-[16px] text-[#0F172A]">{activeReport.executiveSummary}</p>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F4F6F9] p-3 text-[15px] text-[#0F172A] whitespace-pre-wrap">
                    {activeReport.intervention.structuredIncidentReport}
                  </div>
                </>
              )}
            </div>
          )}

          {/* 3. Evidence Details & Screenshot Upload */}
          {activeTab === 'evidence' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-[16px] font-bold text-[#0F172A]">
                  Upload a screenshot (JPEG, PNG, WebP under 4 MB)
                </label>
                <label className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#0B3D91] bg-[#F4F6F9] px-4 py-3 text-[16px] font-semibold text-[#0B3D91] hover:bg-blue-50">
                  <Upload className="h-5 w-5" />
                  <span>{imageName || 'Choose screenshot image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFile}
                    className="hidden"
                  />
                </label>
                {fileError && <p className="text-[15px] font-semibold text-[#DC2626]">{fileError}</p>}
                {imageBase64 && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F4F6F9] p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="truncate text-[15px] text-[#475569]">{imageName}</span>
                      <button
                        type="button"
                        onClick={() => onImageChange(undefined, undefined)}
                        className="inline-flex min-h-[48px] items-center gap-1 px-2 text-[15px] font-semibold text-[#DC2626]"
                      >
                        <X className="h-4 w-4" />
                        Remove
                      </button>
                    </div>
                    <img
                      src={imageBase64}
                      alt="Uploaded screenshot preview"
                      className="max-h-48 w-full rounded object-contain"
                    />
                    <button
                      type="button"
                      onClick={onCheckScreenshot}
                      className="mt-3 min-h-[52px] w-full rounded-xl bg-[#0B3D91] px-4 py-2 text-[16px] font-bold text-white hover:bg-[#082f70]"
                    >
                      Check this screenshot
                    </button>
                  </div>
                )}
              </div>

              <label className="flex min-h-[48px] items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F4F6F9] p-3 text-[16px] font-medium text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={moneyTransferred}
                  onChange={(e) => onMoneyTransferredChange(e.target.checked)}
                  className="h-5 w-5 accent-[#0B3D91]"
                />
                <span>Money or OTP was already shared</span>
              </label>

              {activeReport && (
                <div>
                  <h4 className="text-[16px] font-bold text-[#0F172A]">
                    Details found ({activeReport.evidence.entities.length})
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-[15px] text-[#475569]">
                    {activeReport.evidence.entities.map((ent) => (
                      <li key={ent.id} className="rounded-lg bg-[#F4F6F9] px-3 py-2">
                        <strong className="uppercase text-[#0F172A]">{ent.type}:</strong> {ent.value}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* 4. Five AI Agent Findings & Debate */}
          {activeTab === 'agents' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-[18px] font-bold text-[#0F172A]">Five AI Agents</h3>
                {timeline.map((t) => (
                  <div
                    key={t.agentId}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F4F6F9] p-3 text-[15px]"
                  >
                    <div className="flex items-center justify-between font-bold text-[#0F172A]">
                      <span>{t.agentName}</span>
                      <span className="text-[13px] text-[#0B3D91]">{t.status}</span>
                    </div>
                    <p className="mt-1 text-[#475569]">{t.note || t.role}</p>
                  </div>
                ))}
              </div>
              {activeReport && <AgentDebatePanel debate={activeReport.debate} />}
            </div>
          )}

          {/* 5. Relationship Graph */}
          {activeTab === 'graph' && (
            <div>
              {!activeReport ? (
                <p className="text-[16px] text-[#475569]">
                  Run a safety check first to view the connection graph.
                </p>
              ) : (
                <RelationshipGraph relationship={activeReport.relationship} heightClass="h-[360px]" />
              )}
            </div>
          )}

          {/* 6. Protection Guide */}
          {activeTab === 'guide' && (
            <div className="space-y-3 text-[16px] text-[#0F172A]">
              <h3 className="text-[18px] font-bold">Simple rules to stay safe</h3>
              <ul className="list-disc space-y-2 pl-5 text-[#475569]">
                <li>
                  <strong className="text-[#0F172A]">No "Digital Arrest" in India:</strong> Real
                  police, CBI, or Customs never arrest anyone over video call or ask for money.
                </li>
                <li>
                  <strong className="text-[#0F172A]">Never share OTP or PIN:</strong> Not even with
                  someone claiming to be from your bank.
                </li>
                <li>
                  <strong className="text-[#0F172A]">Do not install AnyDesk / TeamViewer:</strong>{' '}
                  Scammers use these apps to see your screen and empty your account.
                </li>
              </ul>
              <div className="pt-2">
                <a
                  href="https://sancharsaathi.gov.in/sfc/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-2 font-bold text-[#0B3D91] underline"
                >
                  <ExternalLink className="h-4 w-4" />
                  Report spam/scam numbers on Chakshu (sancharsaathi.gov.in/sfc/)
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
