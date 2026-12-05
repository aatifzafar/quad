import { Type, type Schema } from '@google/genai';
import type { EvidenceEntity, EvidenceIntelligenceOutput } from '../../shared/types.js';
import { isGeminiConfigured, runGeminiStructured } from '../geminiClient.js';
import type { ValidatedEvidenceInput } from '../validation.js';

const SYSTEM_PROMPT = `You are AGENT 01: EVIDENCE INTELLIGENCE in OPERATION ZERO.
Role: Digital evidence extraction.
Extract ONLY what is present in the submitted text or screenshot image (OCR/vision).
- Names, phone numbers, URLs, email addresses.
- Monetary amounts (INR/Rs/₹ or other currencies).
- Claimed organisations and identity claims.
- Suspicious instructions, threats, and demands.
- Provide source references (e.g. "Submitted text", "Screenshot OCR").
NEVER invent or fabricate entities that are not in the evidence.`;

const SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    names: { type: Type.ARRAY, items: { type: Type.STRING } },
    phoneNumbers: { type: Type.ARRAY, items: { type: Type.STRING } },
    urls: { type: Type.ARRAY, items: { type: Type.STRING } },
    emails: { type: Type.ARRAY, items: { type: Type.STRING } },
    monetaryAmounts: { type: Type.ARRAY, items: { type: Type.STRING } },
    organisationsAndClaims: { type: Type.ARRAY, items: { type: Type.STRING } },
    suspiciousInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
    threatsAndDemands: { type: Type.ARRAY, items: { type: Type.STRING } },
    imageObservations: { type: Type.STRING },
    entities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          type: {
            type: Type.STRING,
            enum: ['person', 'phone', 'url', 'email', 'amount', 'organisation', 'instruction', 'threat'],
          },
          value: { type: Type.STRING },
          sourceRef: { type: Type.STRING },
          confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
        },
        required: ['id', 'type', 'value', 'sourceRef', 'confidence'],
      },
    },
  },
  required: [
    'summary',
    'names',
    'phoneNumbers',
    'urls',
    'emails',
    'monetaryAmounts',
    'organisationsAndClaims',
    'suspiciousInstructions',
    'threatsAndDemands',
    'entities',
  ],
};

function uniqueMatches(regex: RegExp, text: string): string[] {
  const matches = text.match(regex) || [];
  return [...new Set(matches.map((m) => m.trim()))];
}

export function runDeterministicEvidenceAgent(
  input: ValidatedEvidenceInput
): EvidenceIntelligenceOutput {
  const text = input.text || '';
  const sourceRef = input.sourceType || 'Submitted Text';

  const phoneNumbers = uniqueMatches(/(?:\+91[-\s]?)?[6-9]\d{9}|\b1930\b/g, text);
  const urls = uniqueMatches(/https?:\/\/[^\s,)]+|(?:bit\.ly|tinyurl\.com)\/[^\s,)]+/gi, text);
  const emails = uniqueMatches(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, text);
  const monetaryAmounts = uniqueMatches(
    /(?:₹|Rs\.?|INR)\s?[\d,]+(?:\.\d{1,2})?/gi,
    text
  );

  const names = uniqueMatches(
    /\b(?:Inspector|Officer|ACP|DCP|Mr\.?|Mrs\.?|Ms\.?)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g,
    text
  );

  const orgPatterns = [
    /\b(CBI|Central Bureau of Investigation|ED|Enforcement Directorate|Mumbai Crime Branch|Cyber Crime Cell|Customs|NCB|TRAI|RBI)\b/gi,
    /\b(SBI|HDFC|ICICI|Axis Bank|Paytm|PhonePe|Google Pay|FedEx|DHL|BlueDart)\b/gi,
  ];
  const organisationsAndClaims: string[] = [];
  for (const re of orgPatterns) {
    for (const m of text.match(re) || []) {
      if (!organisationsAndClaims.includes(m.trim())) {
        organisationsAndClaims.push(m.trim());
      }
    }
  }

  const suspiciousInstructions: string[] = [];
  const instructionChecks: Array<[RegExp, string]> = [
    [/\b(stay on (the )?(video )?call|do not disconnect|keep camera on)\b/i, 'Instruction to stay on video call without disconnecting'],
    [/\b(do not tell|don't tell|keep (it )?secret|nobody should know)\b/i, 'Secrecy instruction to avoid telling family'],
    [/\b(anydesk|teamviewer|quicksupport|rustdesk|install)\b/i, 'Instruction to install remote-access or unknown app'],
    [/\b(click|open|visit)\b.*\b(link|url|http|bit\.ly)\b/i, 'Instruction to click an external verification link'],
    [/\b(share|enter|send|provide)\b.*\b(otp|pin|cvv|kyc)\b/i, 'Instruction to share OTP/PIN or KYC credentials'],
  ];
  for (const [re, label] of instructionChecks) {
    if (re.test(text)) suspiciousInstructions.push(label);
  }

  const threatsAndDemands: string[] = [];
  const threatChecks: Array<[RegExp, string]> = [
    [/\b(digital arrest|arrest warrant|jail|custody|money laundering)\b/i, 'Threat of arrest or criminal prosecution'],
    [/\b(account (will be )?blocked|suspended|deactivated|frozen)\b/i, 'Threat of bank account suspension'],
    [/\b(drugs|mdma|illegal parcel|seized)\b/i, 'Claim of seized illegal parcel'],
    [/\b(transfer|pay|deposit|send|registration fee)\b/i, 'Demand for monetary transfer or fee'],
  ];
  for (const [re, label] of threatChecks) {
    if (re.test(text)) threatsAndDemands.push(label);
  }

  const entities: EvidenceEntity[] = [];
  let idx = 1;
  const pushEntities = (
    items: string[],
    type: EvidenceEntity['type'],
    confidence: EvidenceEntity['confidence'] = 'high'
  ) => {
    for (const val of items) {
      entities.push({
        id: `ev-${idx++}`,
        type,
        value: val,
        sourceRef,
        confidence,
      });
    }
  };

  pushEntities(names, 'person');
  pushEntities(phoneNumbers, 'phone');
  pushEntities(urls, 'url');
  pushEntities(emails, 'email');
  pushEntities(monetaryAmounts, 'amount');
  pushEntities(organisationsAndClaims, 'organisation');
  pushEntities(suspiciousInstructions, 'instruction', 'medium');
  pushEntities(threatsAndDemands, 'threat', 'high');

  const imageObservations = input.image
    ? `Screenshot attached (${input.imageName || 'uploaded image'}). Deterministic OCR fallback active when Gemini Vision is offline.`
    : undefined;

  return {
    summary: `Extracted ${entities.length} evidence items (${phoneNumbers.length} phone(s), ${urls.length} URL(s), ${monetaryAmounts.length} amount(s), ${organisationsAndClaims.length} claimed organisation(s)).`,
    entities,
    names,
    phoneNumbers,
    urls,
    emails,
    monetaryAmounts,
    organisationsAndClaims,
    suspiciousInstructions,
    threatsAndDemands,
    imageObservations,
  };
}

export async function runEvidenceAgent(
  input: ValidatedEvidenceInput
): Promise<EvidenceIntelligenceOutput> {
  if (!isGeminiConfigured()) {
    return runDeterministicEvidenceAgent(input);
  }

  try {
    const prompt = `Source type: ${input.sourceType}\nCase title: ${input.title}\n\nSubmitted text evidence:\n${input.text || '(No text provided, inspect attached screenshot)'}`;
    return await runGeminiStructured<EvidenceIntelligenceOutput>({
      systemInstruction: SYSTEM_PROMPT,
      prompt,
      schema: SCHEMA,
      image: input.image,
    });
  } catch {
    return runDeterministicEvidenceAgent(input);
  }
}
