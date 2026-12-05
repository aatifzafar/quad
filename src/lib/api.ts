import type {
  AgentTimelineItem,
  ConsolidatedReport,
  InvestigateRequest,
} from '../../shared/types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export async function streamInvestigation(
  payload: InvestigateRequest,
  onTimeline: (timeline: AgentTimelineItem[]) => void
): Promise<ConsolidatedReport> {
  const response = await fetch(`${API_BASE}/api/investigate/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let errMsg = 'Investigation request failed.';
    try {
      const errJson = await response.json();
      if (errJson?.error) errMsg = errJson.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming not supported by browser.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let finalReport: ConsolidatedReport | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';

    for (const block of blocks) {
      const lines = block.split('\n');
      let eventName = '';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        if (line.startsWith('data:')) dataStr = line.slice(5).trim();
      }
      if (!dataStr) continue;
      const parsed = JSON.parse(dataStr);
      if (eventName === 'timeline') {
        onTimeline(parsed as AgentTimelineItem[]);
      } else if (eventName === 'report') {
        finalReport = parsed as ConsolidatedReport;
      } else if (eventName === 'error') {
        throw new Error(parsed?.error || 'Investigation stream failed.');
      }
    }
  }

  if (!finalReport) {
    throw new Error('Investigation ended without a final report.');
  }

  return finalReport;
}
