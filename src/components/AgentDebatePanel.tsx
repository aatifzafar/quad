import { AlertTriangle, CheckCircle2, GitCompare, ShieldAlert } from 'lucide-react';
import type { ConsolidatedReport } from '../../shared/types';

interface AgentDebatePanelProps {
  debate: ConsolidatedReport['debate'];
}

export function AgentDebatePanel({ debate }: AgentDebatePanelProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompare className="h-5 w-5 text-slate-700" />
          <h3 className="text-sm font-bold text-slate-900">Agent Debate &amp; Reasoning Trail</h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            debate.hasDisagreement
              ? 'border border-amber-200 bg-amber-50 text-amber-700'
              : 'border border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {debate.hasDisagreement ? 'Contradictions Resolved' : 'Consensus'}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-600">{debate.resolutionRationale}</p>

      <div className="mt-4 space-y-2.5">
        {debate.trail.map((entry, i) => {
          const isOrchestrator = entry.agentId === 'orchestrator';
          return (
            <div
              key={`${entry.agentId}-${i}`}
              className={`rounded-lg border p-3 text-xs ${
                isOrchestrator
                  ? 'border-slate-900/20 bg-slate-900 text-white'
                  : 'border-slate-200 bg-slate-50/70 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`font-bold ${isOrchestrator ? 'text-amber-300' : 'text-slate-900'}`}>
                  {entry.agentLabel}
                </span>
                {entry.disagreesWith && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Challenge Raised
                  </span>
                )}
              </div>
              <p className={`mt-1 ${isOrchestrator ? 'text-slate-100' : 'text-slate-700'}`}>
                {entry.stance}
              </p>
              {entry.disagreesWith && (
                <p className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-amber-800">
                  Disagreement note: {entry.disagreesWith}
                </p>
              )}
              {entry.evidenceRefs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {entry.evidenceRefs.map((ref, idx) => (
                    <span
                      key={idx}
                      className={`rounded px-2 py-0.5 text-[11px] ${
                        isOrchestrator
                          ? 'bg-slate-800 text-slate-200'
                          : 'border border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {ref}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {debate.unresolvedUncertainty.length > 0 && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
            <ShieldAlert className="h-4 w-4" />
            Unresolved Uncertainty (Not Fabricated)
          </div>
          <ul className="mt-1.5 space-y-1 text-xs text-amber-900">
            {debate.unresolvedUncertainty.map((item, idx) => (
              <li key={idx}>• {item}</li>
            ))}
          </ul>
        </div>
      )}

      {debate.unresolvedUncertainty.length === 0 && (
        <div className="mt-3 flex items-center gap-1.5 text-xs text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          All submitted claims resolved with available evidence.
        </div>
      )}
    </div>
  );
}
