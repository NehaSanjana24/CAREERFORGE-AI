import type { AgentTraceEntry, CareerAnalysisRecord } from '../types/career';

export async function runSseAnalysisStream(params: {
  url: string;
  token: string;
  body: unknown;
  onStarted?: (data: { analysisId: number; profileId: number }) => void;
  onProgress?: (trace: AgentTraceEntry[]) => void;
}): Promise<CareerAnalysisRecord> {
  const response = await fetch(params.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params.body),
  });

  if (!response.ok) {
    let msg = 'Failed to execute multi-agent analysis.';
    try {
      const errData = await response.json();
      if (errData?.error) msg = errData.error;
    } catch {
      // ignore non-json
    }
    throw new Error(msg);
  }

  if (!response.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalAnalysis: CareerAnalysisRecord | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() || '';

    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      let eventName = 'message';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataStr += line.slice(5).trim();
        }
      }
      if (!dataStr) continue;
      const payload = JSON.parse(dataStr);

      if (eventName === 'started') {
        params.onStarted?.(payload);
      } else if (eventName === 'progress') {
        if (Array.isArray(payload.agentTrace)) {
          params.onProgress?.(payload.agentTrace);
        }
      } else if (eventName === 'completed') {
        finalAnalysis = payload.analysis as CareerAnalysisRecord;
      } else if (eventName === 'error') {
        throw new Error(payload.error || 'Agent orchestration failed.');
      }
    }
  }

  if (!finalAnalysis) {
    throw new Error('Analysis stream ended before completion.');
  }
  return finalAnalysis;
}
