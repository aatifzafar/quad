import { Type, type Schema } from '@google/genai';
import type {
  EvidenceIntelligenceOutput,
  InterventionIntelligenceOutput,
  SocialEngineeringOutput,
  VerificationIntelligenceOutput,
} from '../../shared/types.js';
import { isGeminiConfigured, runGeminiStructured } from '../geminiClient.js';
import type { ValidatedEvidenceInput } from '../validation.js';

const SYSTEM_PROMPT = `You are AGENT 05: INTERVENTION INTELLIGENCE in OPERATION ZERO.
Role: Victim protection and response in India.
Generate:
- Immediate safety instructions
- What the victim should say
- Actions to avoid
- Banking account protection steps
- A family notification message
- A structured incident report
- Relevant Indian reporting channels:
  - If money has already been transferred: prominently recommend calling 1930 immediately AND reporting at https://cybercrime.gov.in/
  - If no financial loss has occurred: provide the Chakshu reporting link https://sancharsaathi.gov.in/sfc/ and https://cybercrime.gov.in/`;

const SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    immediateSafetyInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
    whatToSay: { type: Type.STRING },
    actionsToAvoid: { type: Type.ARRAY, items: { type: Type.STRING } },
    bankingProtectionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
    familyNotificationMessage: { type: Type.STRING },
    structuredIncidentReport: { type: Type.STRING },
    reportingChannels: {
      type: Type.OBJECT,
      properties: {
        call1930Recommended: { type: Type.BOOLEAN },
        cybercrimeUrl: { type: Type.STRING },
        chakshuUrl: { type: Type.STRING },
        primaryChannelNote: { type: Type.STRING },
      },
      required: ['call1930Recommended', 'cybercrimeUrl', 'chakshuUrl', 'primaryChannelNote'],
    },
  },
  required: [
    'summary',
    'immediateSafetyInstructions',
    'whatToSay',
    'actionsToAvoid',
    'bankingProtectionSteps',
    'familyNotificationMessage',
    'structuredIncidentReport',
    'reportingChannels',
  ],
};

export function runDeterministicInterventionAgent(
  input: ValidatedEvidenceInput,
  evidence: EvidenceIntelligenceOutput,
  social: SocialEngineeringOutput,
  verification: VerificationIntelligenceOutput
): InterventionIntelligenceOutput {
  const call1930Recommended = input.moneyTransferred;
  const cybercrimeUrl = 'https://cybercrime.gov.in/';
  const chakshuUrl = 'https://sancharsaathi.gov.in/sfc/';

  const primaryChannelNote = call1930Recommended
    ? 'URGENT FINANCIAL LOSS: Call 1930 (National Cyber Crime Helpline) IMMEDIATELY to freeze the fraudster’s bank trail, then file a complaint at https://cybercrime.gov.in/.'
    : 'NO FINANCIAL LOSS YET: Report the suspicious number/message on Chakshu (https://sancharsaathi.gov.in/sfc/) and log details at https://cybercrime.gov.in/.';

  const familyNotificationMessage = `URGENT FAMILY ALERT: I just received a suspicious ${input.sourceType} (${input.title}). Claimed entities: ${evidence.organisationsAndClaims.join(', ') || 'Unknown'}. Please call me right now before I take any action.`;

  const structuredIncidentReport = [
    `INCIDENT REPORT — CASE ${input.caseId}`,
    `Title: ${input.title}`,
    `Channel: ${input.sourceType}`,
    `Financial Loss Reported: ${input.moneyTransferred ? 'YES (Immediate 1930 escalation)' : 'NO'}`,
    `Extracted Phones: ${evidence.phoneNumbers.join(', ') || 'None'}`,
    `Extracted URLs: ${evidence.urls.join(', ') || 'None'}`,
    `Monetary Demands: ${evidence.monetaryAmounts.join(', ') || 'None'}`,
    `Manipulation Tactics: ${social.tactics.map((t) => t.tactic).join(', ') || 'None'}`,
    `Verification Summary: ${verification.summary}`,
  ].join('\n');

  return {
    summary: primaryChannelNote,
    immediateSafetyInstructions: [
      'Disconnect the call or stop replying immediately. You are not under arrest and not in legal danger.',
      'Do not share OTPs, UPI PINs, Aadhaar/PAN photos, or bank passwords.',
      call1930Recommended
        ? 'Call 1930 right now with your transaction ID and bank details.'
        : 'Report the caller number/URL on Chakshu (sancharsaathi.gov.in/sfc/) and block the contact.',
    ],
    whatToSay: 'I am ending this call now and verifying everything through official channels.',
    actionsToAvoid: [
      'Do NOT transfer money to any "RBI safe account" or pay any registration/verification fee.',
      'Do NOT install AnyDesk, TeamViewer, QuickSupport, or any APK file.',
      'Do NOT keep the incident secret from your family.',
    ],
    bankingProtectionSteps: [
      'If you shared an OTP, PIN, or installed a remote app, call your bank’s official helpline immediately to freeze debit/UPI.',
      'Change your netbanking and UPI PIN from a clean device.',
      'Enable transaction alerts and check your recent bank statement.',
    ],
    familyNotificationMessage,
    structuredIncidentReport,
    reportingChannels: {
      call1930Recommended,
      cybercrimeUrl,
      chakshuUrl,
      primaryChannelNote,
    },
  };
}

export async function runInterventionAgent(
  input: ValidatedEvidenceInput,
  evidence: EvidenceIntelligenceOutput,
  social: SocialEngineeringOutput,
  verification: VerificationIntelligenceOutput
): Promise<InterventionIntelligenceOutput> {
  if (!isGeminiConfigured()) {
    return runDeterministicInterventionAgent(input, evidence, social, verification);
  }

  try {
    const prompt = `Money already transferred: ${input.moneyTransferred}\nCase: ${input.title}\nEvidence: ${JSON.stringify(evidence)}\nSocial Engineering: ${JSON.stringify(social)}\nVerification: ${JSON.stringify(verification)}`;
    const result = await runGeminiStructured<InterventionIntelligenceOutput>({
      systemInstruction: SYSTEM_PROMPT,
      prompt,
      schema: SCHEMA,
    });
    // Guarantee exact Indian reporting URLs & 1930 flag
    result.reportingChannels.call1930Recommended = input.moneyTransferred;
    result.reportingChannels.cybercrimeUrl = 'https://cybercrime.gov.in/';
    result.reportingChannels.chakshuUrl = 'https://sancharsaathi.gov.in/sfc/';
    return result;
  } catch {
    return runDeterministicInterventionAgent(input, evidence, social, verification);
  }
}
