import type {
  AgentDebateEntry,
  AgentId,
  AgentStatus,
  AgentTimelineItem,
  ConsolidatedReport,
  RiskLevel,
} from '../shared/types.js';
import { isGeminiConfigured } from './geminiClient.js';
import { validateInvestigateInput, type ValidatedEvidenceInput } from './validation.js';
import { runEvidenceAgent } from './agents/evidenceAgent.js';
import { runSocialEngineeringAgent } from './agents/socialEngineeringAgent.js';
import { runRelationshipAgent } from './agents/relationshipAgent.js';
import { runVerificationAgent } from './agents/verificationAgent.js';
import { runInterventionAgent } from './agents/interventionAgent.js';

export type ProgressCallback = (timeline: AgentTimelineItem[]) => void;

const INITIAL_TIMELINE = (): AgentTimelineItem[] => [
  {
    agentId: 'evidence',
    agentName: 'Agent 01: Evidence Intelligence',
    role: 'Digital evidence extraction',
    status: 'Waiting',
  },
  {
    agentId: 'social_engineering',
    agentName: 'Agent 02: Social Engineering',
    role: 'Psychological manipulation detection',
    status: 'Waiting',
  },
  {
    agentId: 'relationship',
    agentName: 'Agent 03: Relationship Intelligence',
    role: 'Entity & knowledge graph mapping',
    status: 'Waiting',
  },
  {
    agentId: 'verification',
    agentName: 'Agent 04: Verification Intelligence',
    role: 'Independent claim verification',
    status: 'Waiting',
  },
  {
    agentId: 'intervention',
    agentName: 'Agent 05: Intervention Intelligence',
    role: 'Victim protection & response',
    status: 'Waiting',
  },
];

function updateTimeline(
  timeline: AgentTimelineItem[],
  agentId: AgentId,
  status: AgentStatus,
  note?: string,
  startTimeMs?: number
) {
  const item = timeline.find((t) => t.agentId === agentId);
  if (!item) return;
  const now = new Date().toISOString();
  item.status = status;
  if (status === 'Analysing' && !item.startedAt) {
    item.startedAt = now;
  }
  if (status === 'Completed' || status === 'Needs review') {
    item.completedAt = now;
    if (startTimeMs !== undefined) {
      item.durationMs = Math.max(1, Date.now() - startTimeMs);
    }
  }
  if (note) item.note = note;
}

function computeRiskScore(
  evidenceCount: number,
  manipulationScore: number,
  contradictedCount: number,
  unverifiedCount: number
): { riskScore: number; riskLevel: RiskLevel } {
  const raw =
    manipulationScore * 0.55 +
    contradictedCount * 22 +
    unverifiedCount * 10 +
    Math.min(15, evidenceCount * 2);
  const riskScore = Math.min(100, Math.max(5, Math.round(raw)));

  let riskLevel: RiskLevel = 'LOW';
  if (riskScore >= 75) riskLevel = 'CRITICAL';
  else if (riskScore >= 50) riskLevel = 'HIGH';
  else if (riskScore >= 25) riskLevel = 'MEDIUM';

  return { riskScore, riskLevel };
}

export async function runOrchestratedInvestigation(
  rawBody: unknown,
  onProgress?: ProgressCallback
): Promise<ConsolidatedReport> {
  const validation = validateInvestigateInput(rawBody);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const input: ValidatedEvidenceInput = validation.value;
  const timeline = INITIAL_TIMELINE();
  const emit = () => onProgress?.(timeline.map((t) => ({ ...t })));
  emit();

  // Stage 1: Agent 01 — Evidence Intelligence
  const t01 = Date.now();
  updateTimeline(timeline, 'evidence', 'Analysing', 'Extracting entities and claims');
  emit();
  const evidence = await runEvidenceAgent(input);
  updateTimeline(
    timeline,
    'evidence',
    evidence.entities.length > 0 ? 'Completed' : 'Needs review',
    evidence.summary,
    t01
  );
  emit();

  // Stage 2: Agents 02, 03, 04 run independently in parallel
  const t02 = Date.now();
  const t03 = Date.now();
  const t04 = Date.now();
  updateTimeline(timeline, 'social_engineering', 'Analysing', 'Scanning manipulation tactics');
  updateTimeline(timeline, 'relationship', 'Analysing', 'Constructing entity graph');
  updateTimeline(timeline, 'verification', 'Analysing', 'Evaluating claim legitimacy');
  emit();

  const [socialEngineering, relationship, verification] = await Promise.all([
    runSocialEngineeringAgent(input, evidence).then((res) => {
      updateTimeline(timeline, 'social_engineering', 'Completed', res.summary, t02);
      emit();
      return res;
    }),
    runRelationshipAgent(input, evidence).then((res) => {
      updateTimeline(timeline, 'relationship', 'Completed', res.summary, t03);
      emit();
      return res;
    }),
    runVerificationAgent(input, evidence).then((res) => {
      const status: AgentStatus = res.unverifiedCount > 0 ? 'Needs review' : 'Completed';
      updateTimeline(timeline, 'verification', status, res.summary, t04);
      emit();
      return res;
    }),
  ]);

  // Stage 3: Agent 05 — Intervention Intelligence
  const t05 = Date.now();
  updateTimeline(timeline, 'intervention', 'Analysing', 'Preparing victim protection plan');
  emit();
  const intervention = await runInterventionAgent(
    input,
    evidence,
    socialEngineering,
    verification
  );
  updateTimeline(timeline, 'intervention', 'Completed', intervention.summary, t05);
  emit();

  // Stage 4: Orchestrator Contradiction Detection & Evidence-Based Debate Resolution
  const { riskScore, riskLevel } = computeRiskScore(
    evidence.entities.length,
    socialEngineering.overallManipulationScore,
    verification.contradictedCount,
    verification.unverifiedCount
  );

  const hasDisagreement =
    (socialEngineering.tactics.length > 0 && verification.unverifiedCount > 0) ||
    verification.contradictedCount > 0;

  const unresolvedUncertainty = verification.claims
    .filter((c) => c.status === 'Unverified')
    .map((c) => `${c.claim} — ${c.missingEvidence}`);

  const trail: AgentDebateEntry[] = [
    {
      agentId: 'evidence',
      agentLabel: 'Agent 01: Evidence Intelligence',
      stance: evidence.summary,
      evidenceRefs: evidence.entities.slice(0, 4).map((e) => `${e.type}: ${e.value}`),
    },
    {
      agentId: 'social_engineering',
      agentLabel: 'Agent 02: Social Engineering',
      stance:
        socialEngineering.tactics.length > 0
          ? `High manipulation signal (${socialEngineering.overallManipulationScore}/100): ${socialEngineering.tactics.map((t) => t.tactic).join(', ')}.`
          : 'No strong coercive language detected in text.',
      evidenceRefs: socialEngineering.tactics.map((t) => t.evidenceQuote),
    },
    {
      agentId: 'verification',
      agentLabel: 'Agent 04: Verification Intelligence',
      stance: verification.summary,
      evidenceRefs: verification.claims.map((c) => `${c.status}: ${c.claim}`),
      disagreesWith:
        verification.unverifiedCount > 0 && socialEngineering.tactics.length > 0
          ? 'Flags that claimed identities remain unverified without external official proof, even where urgency is high.'
          : undefined,
    },
    {
      agentId: 'relationship',
      agentLabel: 'Agent 03: Relationship Intelligence',
      stance: relationship.summary,
      evidenceRefs: relationship.edges.slice(0, 4).map((e) => `${e.relationshipKind}: ${e.label}`),
    },
    {
      agentId: 'orchestrator',
      agentLabel: 'Master Orchestrator',
      stance: `${riskLevel} RISK (${riskScore}/100): Resolved agent findings using submitted evidence rather than majority vote. ${intervention.reportingChannels.primaryChannelNote}`,
      evidenceRefs: [
        `Contradicted claims: ${verification.contradictedCount}`,
        `Unverified claims: ${verification.unverifiedCount}`,
        `Manipulation score: ${socialEngineering.overallManipulationScore}/100`,
      ],
    },
  ];

  const resolutionRationale = hasDisagreement
    ? 'Social Engineering detected coercive/impersonation tactics while Verification marked claimed identities as Unverified or Contradicted. Following evidence-first resolution, unverified authority combined with payment/OTP/secrecy demands is classified as high-risk fraud rather than waiting for external proof.'
    : 'All five agents aligned on the risk level based on the extracted evidence.';

  const verdictTitle =
    riskLevel === 'CRITICAL' || riskLevel === 'HIGH'
      ? `High-Risk Suspected Scam (${riskLevel})`
      : riskLevel === 'MEDIUM'
        ? 'Suspicious Communication — Verify Independently'
        : 'Low-Risk Indicators — Stay Cautious';

  return {
    caseId: input.caseId,
    title: input.title,
    createdAt: new Date().toISOString(),
    isSimulated: input.isSimulated,
    engineMode: isGeminiConfigured() ? 'gemini' : 'deterministic-demo',
    moneyTransferred: input.moneyTransferred,
    submittedEvidence: {
      text: input.text,
      sourceType: input.sourceType,
      hasImage: Boolean(input.image),
      imageName: input.imageName,
    },
    riskLevel,
    riskScore,
    verdictTitle,
    executiveSummary: `${verdictTitle}. ${evidence.summary} ${socialEngineering.summary} ${verification.summary}`,
    evidence,
    socialEngineering,
    relationship,
    verification,
    intervention,
    debate: {
      hasDisagreement,
      unresolvedUncertainty,
      resolutionRationale,
      trail,
    },
    timeline,
  };
}
