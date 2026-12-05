import { Type, type Schema } from '@google/genai';
import type {
  EvidenceIntelligenceOutput,
  ManipulationTactic,
  SocialEngineeringOutput,
} from '../../shared/types.js';
import { isGeminiConfigured, runGeminiStructured } from '../geminiClient.js';
import type { ValidatedEvidenceInput } from '../validation.js';

const SYSTEM_PROMPT = `You are AGENT 02: SOCIAL ENGINEERING INTELLIGENCE in OPERATION ZERO.
Role: Psychological manipulation detection.
Analyze the evidence for:
- Fear tactics
- Artificial urgency
- Authority impersonation
- Emotional manipulation
- Secrecy demands
- Isolation tactics
- Financial coercion
- OTP and credential harvesting
Explain clearly why each detected tactic is suspicious. Only report tactics supported by the submitted evidence.`;

const SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    overallManipulationScore: { type: Type.INTEGER },
    summary: { type: Type.STRING },
    tactics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          tactic: {
            type: Type.STRING,
            enum: [
              'Fear tactics',
              'Artificial urgency',
              'Authority impersonation',
              'Emotional manipulation',
              'Secrecy demands',
              'Isolation tactics',
              'Financial coercion',
              'OTP and credential harvesting',
            ],
          },
          severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          evidenceQuote: { type: Type.STRING },
          whySuspicious: { type: Type.STRING },
        },
        required: ['tactic', 'severity', 'evidenceQuote', 'whySuspicious'],
      },
    },
  },
  required: ['overallManipulationScore', 'summary', 'tactics'],
};

const TACTIC_RULES: Array<{
  tactic: ManipulationTactic['tactic'];
  severity: ManipulationTactic['severity'];
  regex: RegExp;
  whySuspicious: string;
  score: number;
}> = [
  {
    tactic: 'Authority impersonation',
    severity: 'high',
    regex: /\b(cbi|police|inspector|crime branch|customs|ed|rbi|sbi|bank|recruiter|hr)\b/i,
    whySuspicious:
      'Fraudsters invoke trusted government, law-enforcement, or banking authorities to bypass critical thinking.',
    score: 24,
  },
  {
    tactic: 'Fear tactics',
    severity: 'high',
    regex: /\b(arrest|warrant|drugs|laundering|blocked|suspended|legal action|police case)\b/i,
    whySuspicious:
      'Creating panic about arrest, legal trouble, or frozen accounts forces victims into compliance.',
    score: 24,
  },
  {
    tactic: 'Artificial urgency',
    severity: 'high',
    regex: /\b(urgent|immediately|within \d+ (hour|min)|today|right now|last chance)\b/i,
    whySuspicious:
      'Short deadlines stop victims from pausing to verify with family or official helplines.',
    score: 18,
  },
  {
    tactic: 'Secrecy demands',
    severity: 'high',
    regex: /\b(do not tell|don't tell|keep (it )?secret|confidential|nobody should know)\b/i,
    whySuspicious:
      'Legitimate investigations or bank processes never forbid you from speaking to family.',
    score: 20,
  },
  {
    tactic: 'Isolation tactics',
    severity: 'high',
    regex: /\b(stay on (video )?call|do not disconnect|skype|whatsapp video|camera on)\b/i,
    whySuspicious:
      'Keeping the victim continuously on video call prevents them from seeking outside help.',
    score: 20,
  },
  {
    tactic: 'Financial coercion',
    severity: 'high',
    regex: /\b(transfer|pay|deposit|send|₹|rs\.?|registration fee|safe account|fine)\b/i,
    whySuspicious:
      'Pressuring the victim to send money to "verify" innocence, unlock jobs, or avoid arrest is classic financial coercion.',
    score: 25,
  },
  {
    tactic: 'OTP and credential harvesting',
    severity: 'high',
    regex: /\b(otp|pin|cvv|kyc|anydesk|teamviewer|verify.*link|bit\.ly)\b/i,
    whySuspicious:
      'Requesting OTPs, KYC updates via unknown links, or remote access apps enables direct account takeover.',
    score: 25,
  },
  {
    tactic: 'Emotional manipulation',
    severity: 'medium',
    regex: /\b(guaranteed|earn daily|life-changing|accident|hospital|help me|trust me)\b/i,
    whySuspicious:
      'Exploits greed, hope, or empathy to lower skepticism before extracting money.',
    score: 15,
  },
];

export function runDeterministicSocialEngineeringAgent(
  input: ValidatedEvidenceInput,
  evidence: EvidenceIntelligenceOutput
): SocialEngineeringOutput {
  const text = `${input.text} ${evidence.threatsAndDemands.join(' ')} ${evidence.suspiciousInstructions.join(' ')}`;
  const tactics: ManipulationTactic[] = [];
  let totalScore = 0;

  for (const rule of TACTIC_RULES) {
    const match = rule.regex.exec(text);
    if (match) {
      tactics.push({
        tactic: rule.tactic,
        severity: rule.severity,
        evidenceQuote: `Matched indicator: "${match[0]}"`,
        whySuspicious: rule.whySuspicious,
      });
      totalScore += rule.score;
    }
  }

  const overallManipulationScore = Math.min(100, totalScore);
  const summary =
    tactics.length > 0
      ? `Detected ${tactics.length} psychological manipulation tactic(s), led by ${tactics[0].tactic}.`
      : 'No overt psychological manipulation phrases matched in the submitted text.';

  return {
    overallManipulationScore,
    summary,
    tactics,
  };
}

export async function runSocialEngineeringAgent(
  input: ValidatedEvidenceInput,
  evidence: EvidenceIntelligenceOutput
): Promise<SocialEngineeringOutput> {
  if (!isGeminiConfigured()) {
    return runDeterministicSocialEngineeringAgent(input, evidence);
  }

  try {
    const prompt = `Submitted evidence:\n${input.text}\n\nExtracted evidence summary:\n${JSON.stringify(evidence, null, 2)}`;
    return await runGeminiStructured<SocialEngineeringOutput>({
      systemInstruction: SYSTEM_PROMPT,
      prompt,
      schema: SCHEMA,
    });
  } catch {
    return runDeterministicSocialEngineeringAgent(input, evidence);
  }
}
