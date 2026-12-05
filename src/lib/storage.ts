import type { ConsolidatedReport } from '../../shared/types';

const STORAGE_KEY = 'operation_zero_case_history_v1';

export function loadCaseHistory(): ConsolidatedReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ConsolidatedReport[]) : [];
  } catch {
    return [];
  }
}

export function saveCaseToHistory(report: ConsolidatedReport): ConsolidatedReport[] {
  const existing = loadCaseHistory().filter((c) => c.caseId !== report.caseId);
  const updated = [report, ...existing].slice(0, 25);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function deleteCaseFromHistory(caseId: string): ConsolidatedReport[] {
  const updated = loadCaseHistory().filter((c) => c.caseId !== caseId);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}
