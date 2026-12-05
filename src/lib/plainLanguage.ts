import type { ConsolidatedReport, ManipulationTactic } from '../../shared/types';

const TACTIC_PLAIN_ENGLISH: Record<ManipulationTactic['tactic'], string> = {
  'Authority impersonation': 'They are pretending to be from the police, bank, or a trusted office.',
  'Fear tactics': 'They are trying to scare you into acting fast.',
  'Artificial urgency': 'They are rushing you so you do not have time to think or check.',
  'Secrecy demands': 'They are telling you not to tell your family or anyone else.',
  'Isolation tactics': 'They are keeping you on the call so you cannot ask for help.',
  'Financial coercion': 'They are asking you to send money or pay a fee urgently.',
  'OTP and credential harvesting': 'They are asking for your OTP, PIN, or to click an unsafe link.',
  'Emotional manipulation': 'They are playing on your feelings or promising easy money.',
};

/**
 * Converts multi-agent technical findings into plain, everyday English bullets
 * backed strictly by the actual ConsolidatedReport.
 */
export function buildPlainLanguageReasons(report: ConsolidatedReport): string[] {
  const reasons: string[] = [];
  const seen = new Set<string>();

  const add = (line: string) => {
    const clean = line.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      reasons.push(clean);
    }
  };

  for (const tactic of report.socialEngineering.tactics) {
    const plain = TACTIC_PLAIN_ENGLISH[tactic.tactic];
    if (plain) add(plain);
  }

  for (const claim of report.verification.claims) {
    if (claim.status === 'Contradicted by evidence') {
      add(`Their claim could not be trusted: ${claim.claim}.`);
    } else if (claim.status === 'Unverified' && reasons.length < 4) {
      add(`We could not verify who they really are (${claim.claim}).`);
    }
  }

  if (reasons.length === 0 && report.evidence.threatsAndDemands.length > 0) {
    for (const threat of report.evidence.threatsAndDemands) {
      add(threat);
    }
  }

  return reasons.slice(0, 5);
}
