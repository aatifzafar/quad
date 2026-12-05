import { Type, type Schema } from '@google/genai';
import type {
  ClaimVerificationItem,
  EvidenceIntelligenceOutput,
  VerificationIntelligenceOutput,
} from '../../shared/types.js';
import { isGeminiConfigured, runGeminiStructured } from '../geminiClient.js';
import type { ValidatedEvidenceInput } from '../validation.js';

const SYSTEM_PROMPT = `You are AGENT 04: VERIFICATION INTELLIGENCE in OPERATION ZERO.
Role: Independent claim verification.
Analyze:
- Is the claimed identity independently verified?
- Is the organisation being impersonated?
- Are the requested actions legitimate?
- What evidence is missing?
- What should the victim independently verify?
CRITICAL RULES:
- Do NOT pretend to query government, banking, or law-enforcement databases.
- Use ONLY these three statuses: "Supported by evidence", "Contradicted by evidence", "Unverified".`;

const SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    unverifiedCount: { type: Type.INTEGER },
    contradictedCount: { type: Type.INTEGER },
    claims: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          claim: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['Supported by evidence', 'Contradicted by evidence', 'Unverified'],
          },
          impersonationLikely: { type: Type.BOOLEAN },
          actionLegitimacy: { type: Type.STRING },
          missingEvidence: { type: Type.STRING },
          howVictimCanVerify: { type: Type.STRING },
        },
        required: [
          'claim',
          'status',
          'impersonationLikely',
          'actionLegitimacy',
          'missingEvidence',
          'howVictimCanVerify',
        ],
      },
    },
  },
  required: ['summary', 'unverifiedCount', 'contradictedCount', 'claims'],
};

export function runDeterministicVerificationAgent(
  input: ValidatedEvidenceInput,
  evidence: EvidenceIntelligenceOutput
): VerificationIntelligenceOutput {
  const claims: ClaimVerificationItem[] = [];
  const text = input.text || '';

  if (evidence.organisationsAndClaims.length > 0 || evidence.names.length > 0) {
    const claimedEntity = [
      ...evidence.names,
      ...evidence.organisationsAndClaims,
    ].join(', ');

    const isLawEnforcement = /\b(cbi|police|ed|customs|ncb|crime branch|digital arrest)\b/i.test(text);
    const hasIllegalDemand =
      evidence.monetaryAmounts.length > 0 ||
      /\b(video call|otp|anydesk|teamviewer|safe account|bit\.ly)\b/i.test(text);

    claims.push({
      claim: `Identity / affiliation claim: ${claimedEntity}`,
      status: isLawEnforcement && hasIllegalDemand ? 'Contradicted by evidence' : 'Unverified',
      impersonationLikely: hasIllegalDemand,
      actionLegitimacy: isLawEnforcement && hasIllegalDemand
        ? 'Contradicted: Indian law enforcement does not conduct "digital arrests" over video calls or demand money transfers.'
        : 'Unverified: No independent proof of official identity is present in the submitted message.',
      missingEvidence:
        'Official verifiable notice, verifiable government/bank domain, or in-person station/branch verification.',
      howVictimCanVerify:
        'Hang up and call the official helpline on the back of your bank card or visit your nearest police station / bank branch.',
    });
  }

  if (evidence.urls.length > 0) {
    const hasShortener = evidence.urls.some((u) => /bit\.ly|tinyurl|http:\/\//i.test(u));
    claims.push({
      claim: `Verification link provided: ${evidence.urls.join(', ')}`,
      status: hasShortener ? 'Contradicted by evidence' : 'Unverified',
      impersonationLikely: hasShortener,
      actionLegitimacy: hasShortener
        ? 'Suspicious: Shortened or non-HTTPS links are inconsistent with official Indian bank portals.'
        : 'Unverified: Domain ownership cannot be assumed safe from message text alone.',
      missingEvidence: 'Official bank app notification or verified `.gov.in` / official bank domain.',
      howVictimCanVerify:
        'Open your official bank app directly instead of clicking any link in SMS or WhatsApp.',
    });
  }

  if (evidence.monetaryAmounts.length > 0) {
    claims.push({
      claim: `Payment / fee demand: ${evidence.monetaryAmounts.join(', ')}`,
      status: 'Contradicted by evidence',
      impersonationLikely: true,
      actionLegitimacy:
        'Illegitimate: Neither police, banks, nor genuine employers require upfront transfers to "verify" accounts or unlock jobs.',
      missingEvidence: 'Any lawful court order, official invoice, or verifiable employment contract.',
      howVictimCanVerify:
        'Do not transfer funds; verify independently with family and official helplines.',
    });
  }

  if (claims.length === 0) {
    claims.push({
      claim: 'Sender authenticity and intent',
      status: /\bdo not share this otp\b/i.test(text) ? 'Supported by evidence' : 'Unverified',
      impersonationLikely: false,
      actionLegitimacy: 'No explicit payment or credential-sharing demand detected, but sender remains unverified.',
      missingEvidence: 'Out-of-band confirmation from the known sender.',
      howVictimCanVerify: 'Confirm directly with the organisation or person using a saved trusted number.',
    });
  }

  const unverifiedCount = claims.filter((c) => c.status === 'Unverified').length;
  const contradictedCount = claims.filter((c) => c.status === 'Contradicted by evidence').length;

  return {
    summary: `Evaluated ${claims.length} claim(s): ${contradictedCount} contradicted by evidence, ${unverifiedCount} unverified.`,
    claims,
    unverifiedCount,
    contradictedCount,
  };
}

export async function runVerificationAgent(
  input: ValidatedEvidenceInput,
  evidence: EvidenceIntelligenceOutput
): Promise<VerificationIntelligenceOutput> {
  if (!isGeminiConfigured()) {
    return runDeterministicVerificationAgent(input, evidence);
  }

  try {
    const prompt = `Verify claims strictly based on the submitted evidence (do not pretend to access external databases).\nText:\n${input.text}\n\nExtracted Evidence:\n${JSON.stringify(evidence, null, 2)}`;
    return await runGeminiStructured<VerificationIntelligenceOutput>({
      systemInstruction: SYSTEM_PROMPT,
      prompt,
      schema: SCHEMA,
    });
  } catch {
    return runDeterministicVerificationAgent(input, evidence);
  }
}
