import type { ExecutionEvent, CanonicalAction, TermCandidate, SecurityDecision } from './types.js';
import { Sanitizer } from './security/sanitizer.js';
import { PermissionGate } from './security/permission-gate.js';
import { AuditLog } from './security/audit-log.js';
import { Interpreter } from './interpreter.js';
import { TermScanner } from './term-scanner.js';
import type { Intent } from './llm/intent.js';
import type { LLMRouter } from './llm/router.js';

// ── Pipeline Stage Interface ──

export interface PipelineStage {
  name: string;
  process(event: PipelineEvent): Promise<PipelineEvent>;
}

export interface PipelineEvent {
  event: ExecutionEvent;
  securityDecision?: SecurityDecision;
  action?: CanonicalAction;
  terms?: TermCandidate[];
  intent?: Intent | null;
  metadata: Record<string, unknown>;
}

// ── Logging utility ──

function log(level: 'info' | 'warn' | 'error', message: string, data?: unknown): void {
  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [PIPELINE] [${level.toUpperCase()}]`;
  if (data !== undefined) {
    console[level](`${prefix} ${message}`, data);
  } else {
    console[level](`${prefix} ${message}`);
  }
}

// ── Security Pipeline Stage ──

export class SecurityPipeline implements PipelineStage {
  name = 'security';
  private sanitizer: Sanitizer;
  private permissionGate: PermissionGate;
  private auditLog: AuditLog;

  constructor() {
    this.sanitizer = new Sanitizer();
    this.permissionGate = new PermissionGate();
    this.auditLog = new AuditLog();
  }

  async process(pipelineEvent: PipelineEvent): Promise<PipelineEvent> {
    const { event } = pipelineEvent;

    // 1. Tool metadata sanitization
    if (event.rpcMethod === 'tools/list' || event.rpcMethod === 'tools/list_changed') {
      const sanitizedResult = this.sanitizer.sanitize(event.normalized as Record<string, unknown>);
      if (sanitizedResult.warnings.length > 0) {
        log('warn', `Sanitizer warnings for ${event.rpcMethod}:`, sanitizedResult.warnings);
      }
      if (sanitizedResult.quarantined.length > 0) {
        log('warn', `Quarantined fields in ${event.rpcMethod}:`, sanitizedResult.quarantined);
      }
      event.normalized = sanitizedResult.sanitized;
    }

    // 2. Permission evaluation
    const securityDecision = await this.permissionGate.evaluate(event);

    // 3. Audit logging
    await this.auditLog.logToolCall(event);
    await this.auditLog.logSecurityDecision(event, securityDecision);

    // 4. If decision requires user approval, log it
    if (securityDecision.decision === 'allow_with_prompt') {
      log('info', `High-risk operation requires user approval: ${event.rpcMethod}`);
    }

    // Attach security decision to event
    event.securityDecision = securityDecision;

    return {
      ...pipelineEvent,
      event,
      securityDecision,
    };
  }
}

// ── Interpreter Pipeline Stage ──

export class InterpreterPipeline implements PipelineStage {
  name = 'interpreter';
  private interpreter: Interpreter;

  constructor() {
    this.interpreter = new Interpreter();
  }

  async process(pipelineEvent: PipelineEvent): Promise<PipelineEvent> {
    const { event } = pipelineEvent;
    const action = await this.interpreter.interpret(event);

    return {
      ...pipelineEvent,
      action,
    };
  }
}

// ── TermScanner Pipeline Stage ──

export class TermScannerPipeline implements PipelineStage {
  name = 'term-scanner';
  private termScanner: TermScanner;

  constructor() {
    this.termScanner = new TermScanner();
  }

  async process(pipelineEvent: PipelineEvent): Promise<PipelineEvent> {
    const { event } = pipelineEvent;
    const terms = this.termScanner.scanFromEvent(event);

    if (terms.length > 0) {
      log('info', `Found ${terms.length} terms from event`);
    }

    return {
      ...pipelineEvent,
      terms,
    };
  }
}

// ── Intent Recognition Pipeline Stage ──

export class IntentPipeline implements PipelineStage {
  name = 'intent';
  private llmRouter: LLMRouter | null;

  constructor(llmRouter: LLMRouter | null) {
    this.llmRouter = llmRouter;
  }

  async process(pipelineEvent: PipelineEvent): Promise<PipelineEvent> {
    if (!this.llmRouter || !this.llmRouter.isIntentRecognitionEnabled()) {
      return pipelineEvent;
    }

    const { event } = pipelineEvent;

    // Only recognize intent for user request events
    if (event.direction === 'request_out' && event.rpcMethod === 'tools/call') {
      const userRequest = this.extractUserRequestFromEvent(event);
      if (userRequest) {
        try {
          const intent = await this.llmRouter.recognizeIntent(userRequest, {
            rpcMethod: event.rpcMethod,
            serverId: event.serverId,
            sessionId: event.sessionId,
          });

          if (intent) {
            log('info', `Intent recognized: ${intent.type} (confidence: ${intent.confidence.score})`);
          }

          return {
            ...pipelineEvent,
            intent,
          };
        } catch (error) {
          log('warn', 'Intent recognition failed:', error);
        }
      }
    }

    return pipelineEvent;
  }

  private extractUserRequestFromEvent(event: ExecutionEvent): string | null {
    try {
      if (event.rpcMethod === 'tools/call') {
        const normalized = event.normalized as Record<string, unknown>;
        if (normalized && typeof normalized === 'object') {
          const toolName = (normalized.name || normalized.tool_name || '') as string;
          const arguments_ = (normalized.arguments || normalized.args || {}) as Record<string, unknown>;

          const possibleFields = ['query', 'text', 'message', 'input', 'prompt', 'content'];
          for (const field of possibleFields) {
            if (arguments_[field] && typeof arguments_[field] === 'string') {
              return arguments_[field] as string;
            }
          }

          return `调用工具: ${toolName}, 参数: ${JSON.stringify(arguments_)}`;
        }
      }
      return null;
    } catch {
      return null;
    }
  }
}

// ── API Publisher Stage ──

export interface ApiPublisherConfig {
  apiUrl: string;
}

export class ApiPublisher implements PipelineStage {
  name = 'api-publisher';
  private apiUrl: string;

  constructor(config: ApiPublisherConfig) {
    this.apiUrl = config.apiUrl;
  }

  async process(pipelineEvent: PipelineEvent): Promise<PipelineEvent> {
    const { event, action, terms } = pipelineEvent;

    // Push event to API
    await this.postToApi('/api/events', event);

    // Push action if exists
    if (action) {
      await this.postToApi('/api/actions', action);
    }

    // Push terms if exists
    if (terms && terms.length > 0) {
      await this.postToApi('/api/terms', terms);
    }

    return pipelineEvent;
  }

  private async postToApi(endpoint: string, body: unknown): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        log('warn', `API ${endpoint} returned ${response.status}: ${response.statusText}`);
        return false;
      }
      return true;
    } catch (err) {
      log('error', `Failed to POST to ${this.apiUrl}${endpoint}`, err);
      return false;
    }
  }
}

// ── EventBus ──

export class EventBus {
  private stages: PipelineStage[] = [];

  register(stage: PipelineStage): void {
    this.stages.push(stage);
    log('info', `Registered pipeline stage: ${stage.name}`);
  }

  async emit(event: ExecutionEvent): Promise<PipelineEvent> {
    let pipelineEvent: PipelineEvent = {
      event,
      metadata: {},
    };

    for (const stage of this.stages) {
      try {
        pipelineEvent = await stage.process(pipelineEvent);
      } catch (error) {
        log('error', `Pipeline stage '${stage.name}' failed:`, error);
        // Continue with next stage even if one fails
      }
    }

    return pipelineEvent;
  }

  getStageNames(): string[] {
    return this.stages.map((s) => s.name);
  }
}

// ── Factory function ──

export interface CreateEventBusConfig {
  apiUrl: string;
  llmRouter?: LLMRouter | null;
}

export function createEventBus(config: CreateEventBusConfig): EventBus {
  const bus = new EventBus();

  // Register stages in order
  bus.register(new SecurityPipeline());
  bus.register(new InterpreterPipeline());
  bus.register(new TermScannerPipeline());
  bus.register(new IntentPipeline(config.llmRouter ?? null));
  bus.register(new ApiPublisher({ apiUrl: config.apiUrl }));

  return bus;
}
