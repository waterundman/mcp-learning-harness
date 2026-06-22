// ── 传输层 ──
export type TransportType = 'stdio' | 'streamable_http';
export type EventDirection = 'request_out' | 'response_in' | 'notification_in' | 'notification_out';
export type RiskLevel = 'read' | 'write' | 'destructive' | 'credentialed';
export type ActionType = 'create' | 'read' | 'update' | 'delete' | 'configure' | 'debug' | 'list' | 'search';

// ── MCP 事件 ──
export interface ExecutionEvent {
  eventId: string;
  timestamp: string;
  rpcMethod: string;
  serverId: string;
  requestId: string | number | null;
  taskId: string | null;
  parentEventId: string | null;
  transport: TransportType;
  direction: EventDirection;
  sessionId: string;
  traceId: string;
  normalized: Record<string, unknown>;
  rawFrame: Record<string, unknown>;
  riskLevel: RiskLevel | null;
  securityDecision?: SecurityDecision;
}

// ── 规范化动作 ──
export interface CanonicalAction {
  actionId: string;
  eventId: string;
  actionType: ActionType;
  intent: string;
  objects: string[];
  parameters: Record<string, unknown>;
  riskLevel: RiskLevel;
  confidence: number;
  serverFamily: string;
  createdAt: string;
}

// ── 术语 ──
export interface TermCandidate {
  termId: string;
  surface: string;
  normalized: string;
  domain: string;
  evidence: string[];
  layeredExplanation: {
    l1_concept: string;
    l2_usage: string;
    l3_parameters: string;
    l4_principle: string;
  };
  confidence: number;
}

// ── 安全 ──
export interface SecurityDecision {
  decision: 'allow' | 'allow_with_prompt' | 'deny' | 'quarantine';
  reason: string;
  requiredScopes: string[];
  policyRefs: string[];
}

// ── 学习 ──
export interface LearningPlan {
  goal: string;
  steps: LearningStep[];
}

export interface LearningStep {
  conceptKey: string;
  reason: string;
  mode: 'read' | 'watch' | 'simulate' | 'execute' | 'quiz';
  estimatedEffortMin: number;
}

// ── 图谱 ──
export type NodeType = 'action' | 'object' | 'term' | 'concept' | 'risk' | 'exercise';
export type EdgeType = 'requires' | 'uses' | 'causes' | 'explains' | 'validated_by' | 'fails_with';

export interface ConceptNode {
  nodeId: string;
  tenantId: string;
  nodeKey: string;
  nodeType: NodeType;
  title: string;
  attrs: Record<string, unknown>;
  embedding?: number[];
  createdAt: string;
}

export interface ConceptEdge {
  edgeId: string;
  tenantId: string;
  fromNode: string;
  toNode: string;
  edgeType: EdgeType;
  weight: number;
  evidenceEventId?: string;
  createdAt: string;
}

export interface SubGraph {
  nodes: ConceptNode[];
  edges: ConceptEdge[];
  rootKey: string;
  depth: number;
}

// ── 安全策略 ──
export interface PermissionPolicy {
  riskLevel: RiskLevel;
  autoApprove: boolean;
  requiresConfirmation: boolean;
  blocked: boolean;
}

// ── 事件存储接口 ──
export interface EventStore {
  insertEvent(event: ExecutionEvent): Promise<void>;
  queryBySession(sessionId: string): Promise<ExecutionEvent[]>;
  queryByMethod(rpcMethod: string): Promise<ExecutionEvent[]>;
  queryByTraceId(traceId: string): Promise<ExecutionEvent[]>;
  getEventCount(): Promise<number>;
}

// ── 数据库行 ──
export interface McpEventRow {
  event_id: string;
  tenant_id: string;
  session_id: string;
  server_id: string;
  transport: TransportType;
  direction: EventDirection;
  rpc_method: string;
  request_id: string | null;
  task_id: string | null;
  parent_event_id: string | null;
  ts: Date;
  raw_frame: Record<string, unknown>;
  normalized: Record<string, unknown>;
  risk_level: RiskLevel | null;
  trace_id: string;
}

// ── 共享工具函数 ──
export function extractToolName(event: ExecutionEvent): string {
  const method = event.rpcMethod ?? '';
  if (method.startsWith('tools/call/')) return method.slice('tools/call/'.length);
  if (method === 'tools/call') {
    const name = event.normalized?.toolName ?? event.normalized?.name;
    if (typeof name === 'string') return name;
  }
  const name = event.normalized?.toolName ?? event.normalized?.name;
  if (typeof name === 'string') return name;
  return method;
}
