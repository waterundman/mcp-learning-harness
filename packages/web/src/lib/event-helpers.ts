import type { ExecutionEvent, CanonicalAction, TermCandidate } from './types';

export function createMcpEvent(partial: Partial<ExecutionEvent> = {}): ExecutionEvent {
  const now = new Date().toISOString();
  return {
    eventId: partial.eventId ?? `evt-${Date.now()}`,
    timestamp: partial.timestamp ?? now,
    rpcMethod: partial.rpcMethod ?? 'unknown',
    serverId: partial.serverId ?? 'unknown',
    requestId: partial.requestId ?? null,
    taskId: partial.taskId ?? null,
    parentEventId: partial.parentEventId ?? null,
    transport: partial.transport ?? 'stdio',
    direction: partial.direction ?? 'request_out',
    sessionId: partial.sessionId ?? 'default',
    traceId: partial.traceId ?? `trace-${Date.now()}`,
    normalized: partial.normalized ?? {},
    rawFrame: partial.rawFrame ?? {},
    riskLevel: partial.riskLevel ?? null,
  };
}

export function createCanonicalAction(partial: Partial<CanonicalAction> = {}): CanonicalAction {
  return {
    actionId: partial.actionId ?? `act-${Date.now()}`,
    eventId: partial.eventId ?? '',
    actionType: partial.actionType ?? 'read',
    intent: partial.intent ?? '',
    objects: partial.objects ?? [],
    parameters: partial.parameters ?? {},
    riskLevel: partial.riskLevel ?? 'read',
    confidence: partial.confidence ?? 0.9,
    serverFamily: partial.serverFamily ?? 'unknown',
    createdAt: partial.createdAt ?? new Date().toISOString(),
  };
}

export function createTermCandidate(partial: Partial<TermCandidate> = {}): TermCandidate {
  return {
    termId: partial.termId ?? `term-${Date.now()}`,
    surface: partial.surface ?? '',
    normalized: partial.normalized ?? '',
    domain: partial.domain ?? 'general',
    evidence: partial.evidence ?? [],
    layeredExplanation: partial.layeredExplanation ?? {
      l1_concept: '',
      l2_usage: '',
      l3_parameters: '',
      l4_principle: '',
    },
    confidence: partial.confidence ?? 0.8,
  };
}
