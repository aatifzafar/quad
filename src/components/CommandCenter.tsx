import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  FileSearch,
  Filter,
  MoreVertical,
  Network,
  PhoneCall,
  Play,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ConsolidatedReport, RelationshipIntelligenceOutput } from '../../shared/types';
import { DEMO_CASES, type DemoCaseTemplate } from '../data/demoCases';
import { RelationshipGraph } from './RelationshipGraph';

interface CommandCenterProps {
  history: ConsolidatedReport[];
  onStartNewCase: () => void;
  onLaunchDemoCase: (demo: DemoCaseTemplate) => void;
  onOpenReport: (report: ConsolidatedReport) => void;
  onDeleteCase: (caseId: string) => void;
}

const DEFAULT_COMMAND_GRAPH: RelationshipIntelligenceOutput = {
  summary: 'Multi-Agent Intelligence Topology (Run or open a case to inspect live entity links)',
  nodes: [
    {
      id: 'hub',
      label: 'Master Orchestrator',
      nodeType: 'event',
      details: 'Coordinates 5 independent AI agents and resolves contradictions using evidence.',
      sourceRef: 'System Architecture',
      riskTag: 'medium',
    },
    {
      id: 'a1',
      label: '01 Evidence Intel',
      nodeType: 'message',
      details: 'Extracts phones, URLs, amounts, and claims.',
      sourceRef: 'Agent 01',
      riskTag: 'low',
    },
    {
      id: 'a2',
      label: '02 Social Engineering',
      nodeType: 'person',
      details: 'Detects fear, urgency, secrecy, and authority impersonation.',
      sourceRef: 'Agent 02',
      riskTag: 'high',
    },
    {
      id: 'a3',
      label: '03 Relationship Graph',
      nodeType: 'website',
      details: 'Maps extracted vs verified entity links.',
      sourceRef: 'Agent 03',
      riskTag: 'medium',
    },
    {
      id: 'a4',
      label: '04 Verification',
      nodeType: 'organisation',
      details: 'Flags unverified or contradicted claims.',
      sourceRef: 'Agent 04',
      riskTag: 'medium',
    },
    {
      id: 'a5',
      label: '05 Intervention',
      nodeType: 'payment',
      details: 'Routes victims to 1930, cybercrime.gov.in, or Chakshu.',
      sourceRef: 'Agent 05',
      riskTag: 'low',
    },
  ],
  edges: [
    { id: 'e1', source: 'hub', target: 'a1', label: 'extracts entities', relationshipKind: 'verified', evidenceRef: 'Pipeline' },
    { id: 'e2', source: 'hub', target: 'a2', label: 'scores coercion', relationshipKind: 'verified', evidenceRef: 'Pipeline' },
    { id: 'e3', source: 'hub', target: 'a3', label: 'maps graph', relationshipKind: 'verified', evidenceRef: 'Pipeline' },
    { id: 'e4', source: 'hub', target: 'a4', label: 'checks claims', relationshipKind: 'verified', evidenceRef: 'Pipeline' },
    { id: 'e5', source: 'hub', target: 'a5', label: 'protects victim', relationshipKind: 'verified', evidenceRef: 'Pipeline' },
  ],
};

function severityBadgeClass(level: string) {
  if (level === 'CRITICAL') return 'bg-red-600 text-white';
  if (level === 'HIGH') return 'bg-orange-500 text-white';
  if (level === 'MEDIUM') return 'bg-amber-500 text-white';
  return 'bg-emerald-600 text-white';
}

export function CommandCenter({
  history,
  onStartNewCase,
  onLaunchDemoCase,
  onOpenReport,
  onDeleteCase,
}: CommandCenterProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'SIMULATED' | 'LIVE'>('ALL');
  const [activeTab, setActiveTab] = useState<'feed' | 'table' | 'analysis'>('feed');

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      if (severityFilter !== 'ALL' && item.riskLevel !== severityFilter) return false;
      if (sourceFilter === 'SIMULATED' && !item.isSimulated) return false;
      if (sourceFilter === 'LIVE' && item.isSimulated) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.caseId.toLowerCase().includes(q) ||
          item.submittedEvidence.text.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [history, severityFilter, sourceFilter, searchQuery]);

  const criticalCount = history.filter((c) => c.riskLevel === 'CRITICAL').length;
  const highCount = history.filter((c) => c.riskLevel === 'HIGH').length;
  const mediumCount = history.filter((c) => c.riskLevel === 'MEDIUM').length;
  const lowCount = history.filter((c) => c.riskLevel === 'LOW').length;
  const unverifiedClaims = history.reduce((sum, c) => sum + c.verification.unverifiedCount, 0);
  const avgRisk =
    history.length > 0
      ? Math.round(history.reduce((sum, c) => sum + c.riskScore, 0) / history.length)
      : 0;

  const latestGraph = history[0]?.relationship ?? DEFAULT_COMMAND_GRAPH;

  const riskChartData = [
    { name: 'Critical', count: criticalCount, color: '#DC2626' },
    { name: 'High', count: highCount, color: '#F97316' },
    { name: 'Medium', count: mediumCount, color: '#EAB308' },
    { name: 'Low', count: lowCount, color: '#16A34A' },
  ];

  const agentActivityData = [
    { agent: '01 Evidence', runs: history.length },
    { agent: '02 Social Eng', runs: history.length },
    { agent: '03 Relations', runs: history.length },
    { agent: '04 Verify', runs: history.length },
    { agent: '05 Intervene', runs: history.length },
  ];

  return (
    <div className="space-y-6">
      {/* Filter Threats / Investigations Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Filter className="h-4 w-4 text-slate-500" />
          Filter Investigations
        </div>
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cases, IOCs, phone numbers, URLs..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:outline-none"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'ALL' | 'SIMULATED' | 'LIVE')}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:outline-none"
            >
              <option value="ALL">All Sources</option>
              <option value="SIMULATED">Simulated Cases</option>
              <option value="LIVE">Live Investigations</option>
            </select>
          </div>
        </div>
      </div>

      {/* Segmented View Tabs */}
      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
        {(
          [
            ['feed', 'Investigation Feed'],
            ['table', 'Table View'],
            ['analysis', 'Graph & Analysis'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main 2-Column Intelligence Layout (Feed/Table/Analysis + Summary Sidebar) */}
      {activeTab === 'analysis' ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Network className="h-5 w-5 text-slate-700" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {history[0]
                      ? `Latest Investigation Graph — ${history[0].caseId}`
                      : 'Multi-Agent Investigation Graph'}
                  </h2>
                  <p className="text-xs text-slate-500">{latestGraph.summary}</p>
                </div>
              </div>
              {history[0] && (
                <button
                  type="button"
                  onClick={() => onOpenReport(history[0])}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Open Full Case
                </button>
              )}
            </div>
            <RelationshipGraph relationship={latestGraph} heightClass="h-[380px]" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">Risk Severity Distribution</h3>
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={riskChartData}>
                    <XAxis dataKey="name" stroke="#64748B" fontSize={12} />
                    <YAxis stroke="#64748B" fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {riskChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">Multi-Agent Execution Activity</h3>
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={agentActivityData}>
                    <XAxis dataKey="agent" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="runs" fill="#0F172A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left 8 Cols: Live Investigation Feed or Table View */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Shield className="h-4 w-4 text-slate-600" />
                  Live Investigation Feed ({DEMO_CASES.length + filteredHistory.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Simulated fraud scenarios &amp; active multi-agent case investigations
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                5 Independent Agents
              </span>
            </div>

            {activeTab === 'feed' ? (
              <div className="mt-4 space-y-3">
                {/* Preloaded Simulated Cases */}
                {DEMO_CASES.map((demo) => (
                  <div
                    key={demo.caseId}
                    className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{demo.title}</h3>
                          <span className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            High Risk
                          </span>
                          <span className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            SIMULATED
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{demo.shortDescription}</p>
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <FileSearch className="h-3 w-3" /> {demo.sourceType}
                          </span>
                          <span>• Preloaded Demo</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onLaunchDemoCase(demo)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                      >
                        <Play className="h-3 w-3" />
                        Investigate
                      </button>
                    </div>
                  </div>
                ))}

                {/* Saved History Cases */}
                {filteredHistory.map((item) => (
                  <div
                    key={item.caseId}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-slate-300"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${severityBadgeClass(
                              item.riskLevel
                            )}`}
                          >
                            {item.riskLevel}
                          </span>
                          <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {item.isSimulated ? 'SIMULATED' : 'LIVE'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{item.executiveSummary}</p>
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                          <span className="font-mono">{item.caseId}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />{' '}
                            {new Date(item.createdAt).toLocaleString()}
                          </span>
                          <span>Confidence: {item.riskScore}%</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenReport(item)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCase(item.caseId)}
                          title="Delete case"
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 font-semibold">Case ID</th>
                      <th className="py-2 font-semibold">Title</th>
                      <th className="py-2 font-semibold">Severity</th>
                      <th className="py-2 font-semibold">Score</th>
                      <th className="py-2 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredHistory.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          No saved investigations yet. Launch a simulated case to populate this table.
                        </td>
                      </tr>
                    ) : (
                      filteredHistory.map((item) => (
                        <tr key={item.caseId} className="hover:bg-slate-50">
                          <td className="py-2.5 font-mono font-semibold text-slate-700">
                            {item.caseId}
                          </td>
                          <td className="py-2.5 font-medium text-slate-900">{item.title}</td>
                          <td className="py-2.5">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${severityBadgeClass(
                                item.riskLevel
                              )}`}
                            >
                              {item.riskLevel}
                            </span>
                          </td>
                          <td className="py-2.5 tabular-nums font-semibold">{item.riskScore}/100</td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => onOpenReport(item)}
                              className="mr-2 font-semibold text-slate-700 hover:underline"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCase(item.caseId)}
                              className="text-red-600 hover:underline"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right 4 Cols: Intelligence Summary 2x2 + Quick Actions */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <BarChart3 className="h-4 w-4 text-slate-600" />
                Intelligence Summary
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-red-50/80 p-4 text-center">
                  <p className="text-2xl font-extrabold tabular-nums text-red-600">
                    {criticalCount}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-red-600">Critical</p>
                </div>
                <div className="rounded-xl bg-orange-50/80 p-4 text-center">
                  <p className="text-2xl font-extrabold tabular-nums text-orange-600">
                    {highCount}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-orange-600">High</p>
                </div>
                <div className="rounded-xl bg-amber-50/80 p-4 text-center">
                  <p className="text-2xl font-extrabold tabular-nums text-amber-600">
                    {mediumCount}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-amber-600">Medium</p>
                </div>
                <div className="rounded-xl bg-blue-50/80 p-4 text-center">
                  <p className="text-2xl font-extrabold tabular-nums text-blue-600">{lowCount}</p>
                  <p className="mt-0.5 text-xs font-medium text-blue-600">Low</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">Quick Actions</h2>
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={onStartNewCase}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Plus className="h-4 w-4 text-slate-500" />
                  Start New Fraud Investigation
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchDemoCase(DEMO_CASES[0])}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Play className="h-4 w-4 text-slate-500" />
                  Run Digital Arrest Demo
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('analysis')}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Network className="h-4 w-4 text-slate-500" />
                  Inspect Investigation Graph
                </button>
                <a
                  href="tel:1930"
                  className="flex w-full items-center gap-2.5 rounded-lg border border-red-200 bg-red-50/60 px-3.5 py-2.5 text-left text-xs font-semibold text-red-700 transition hover:bg-red-50"
                >
                  <PhoneCall className="h-4 w-4 text-red-600" />
                  Call 1930 Cyber Helpline
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom SOC Section: 4-KPI Row + Recent Investigations (Vulnerability-Management style) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Case &amp; Evidence Overview</h2>
            <p className="text-xs text-slate-500">
              Track, assess, and resolve multi-agent fraud investigations
            </p>
          </div>
          <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            {history.length} Investigations
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Cases</span>
              <Shield className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
              {history.length}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">Stored in browser</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Critical &amp; High</span>
              <AlertTriangle className="h-4 w-4 text-red-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
              {criticalCount + highCount}
            </p>
            <p className="mt-0.5 text-[11px] text-red-600">Priority escalations</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Unverified Claims</span>
              <ShieldAlert className="h-4 w-4 text-orange-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
              {unverifiedClaims}
            </p>
            <p className="mt-0.5 text-[11px] text-orange-600">Requires verification</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Avg Risk Score</span>
              <Activity className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{avgRisk}</p>
            <p className="mt-0.5 text-[11px] text-amber-600">0–100 scale</p>
          </div>
        </div>

        <div className="mt-5">
          <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Activity className="h-3.5 w-3.5" /> Recent Agent Investigations
          </h3>
          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
              No completed runs yet. Click <strong>Investigate</strong> on any demo case above or{' '}
              <strong>Start Investigation</strong>.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {history.slice(0, 5).map((item) => (
                <div
                  key={item.caseId}
                  className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-400">
                      {item.caseId} • {item.submittedEvidence.sourceType}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-red-600">
                      {item.verification.contradictedCount} contradicted
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      completed
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenReport(item)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Open Case"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
