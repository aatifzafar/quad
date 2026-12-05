export type AgentStatus = 'Waiting' | 'Analysing' | 'Completed' | 'Needs review';

export type AgentId =
  | 'evidence'
  | 'social_engineering'
  | 'relationship'
  | 'verification'
  | 'intervention';

export type VerificationStatus =
  | 'Supported by evidence'
  | 'Contradicted by evidence'
  | 'Unverified';

export type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface EvidenceEntity {
  id: string;
  type: 'person' | 'phone' | 'url' | 'email' | 'amount' | 'organisation' | 'instruction' | 'threat';
  value: string;
  sourceRef: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface EvidenceIntelligenceOutput {
  summary: string;
  entities: EvidenceEntity[];
  names: string[];
  phoneNumbers: string[];
  urls: string[];
  emails: string[];
  monetaryAmounts: string[];
  organisationsAndClaims: string[];
  suspiciousInstructions: string[];
  threatsAndDemands: string[];
  imageObservations?: string;
}

export interface ManipulationTactic {
  tactic:
    | 'Fear tactics'
    | 'Artificial urgency'
    | 'Authority impersonation'
    | 'Emotional manipulation'
    | 'Secrecy demands'
    | 'Isolation tactics'
    | 'Financial coercion'
    | 'OTP and credential harvesting';
  severity: 'high' | 'medium' | 'low';
  evidenceQuote: string;
  whySuspicious: string;
}

export interface SocialEngineeringOutput {
  overallManipulationScore: number; // 0-100
  summary: string;
  tactics: ManipulationTactic[];
}

export interface GraphNodeData {
  id: string;
  label: string;
  nodeType:
    | 'phone'
    | 'person'
    | 'organisation'
    | 'website'
    | 'payment'
    | 'message'
    | 'event';
  details: string;
  sourceRef: string;
  riskTag: 'high' | 'medium' | 'low';
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  label: string;
  relationshipKind: 'extracted' | 'verified';
  evidenceRef: string;
}

export interface RelationshipIntelligenceOutput {
  summary: string;
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
}

export interface ClaimVerificationItem {
  claim: string;
  status: VerificationStatus;
  impersonationLikely: boolean;
  actionLegitimacy: string;
  missingEvidence: string;
  howVictimCanVerify: string;
}

export interface VerificationIntelligenceOutput {
  summary: string;
  claims: ClaimVerificationItem[];
  unverifiedCount: number;
  contradictedCount: number;
}

export interface InterventionIntelligenceOutput {
  summary: string;
  immediateSafetyInstructions: string[];
  whatToSay: string;
  actionsToAvoid: string[];
  bankingProtectionSteps: string[];
  familyNotificationMessage: string;
  structuredIncidentReport: string;
  reportingChannels: {
    call1930Recommended: boolean;
    cybercrimeUrl: string;
    chakshuUrl: string;
    primaryChannelNote: string;
  };
}

export interface AgentDebateEntry {
  agentId: AgentId | 'orchestrator';
  agentLabel: string;
  stance: string;
  evidenceRefs: string[];
  disagreesWith?: string;
}

export interface AgentTimelineItem {
  agentId: AgentId;
  agentName: string;
  role: string;
  status: AgentStatus;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
  note?: string;
}

export interface ConsolidatedReport {
  caseId: string;
  title: string;
  createdAt: string;
  isSimulated: boolean;
  engineMode: 'gemini' | 'deterministic-demo';
  moneyTransferred: boolean;
  submittedEvidence: {
    text: string;
    sourceType: string;
    hasImage: boolean;
    imageName?: string;
  };
  riskLevel: RiskLevel;
  riskScore: number; // 0-100
  verdictTitle: string;
  executiveSummary: string;
  evidence: EvidenceIntelligenceOutput;
  socialEngineering: SocialEngineeringOutput;
  relationship: RelationshipIntelligenceOutput;
  verification: VerificationIntelligenceOutput;
  intervention: InterventionIntelligenceOutput;
  debate: {
    hasDisagreement: boolean;
    unresolvedUncertainty: string[];
    resolutionRationale: string;
    trail: AgentDebateEntry[];
  };
  timeline: AgentTimelineItem[];
}

export interface InvestigateRequest {
  caseId?: string;
  title?: string;
  text: string;
  sourceType?: string;
  imageBase64?: string;
  imageName?: string;
  moneyTransferred?: boolean;
  isSimulated?: boolean;
}
