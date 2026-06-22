import type { ExecutionEvent, SecurityDecision } from '../types.js';
import { getPool } from '../db/pool.js';
import { randomUUID } from 'node:crypto';

export interface AuditEntry {
  auditId: string;
  timestamp: string;
  eventType: 'tool_call' | 'security_decision' | 'user_approval' | 'error';
  eventId: string | null;
  details: Record<string, unknown>;
  severity: 'info' | 'warning' | 'critical';
}

export class AuditLog {
  async logToolCall(event: ExecutionEvent): Promise<void> {
    await this.writeEntry({
      auditId: randomUUID(),
      timestamp: new Date().toISOString(),
      eventType: 'tool_call',
      eventId: event.eventId,
      details: {
        rpcMethod: event.rpcMethod,
        serverId: event.serverId,
        riskLevel: event.riskLevel,
        direction: event.direction,
      },
      severity: event.riskLevel === 'destructive' ? 'critical' : 'info',
    });
  }

  async logSecurityDecision(event: ExecutionEvent, decision: SecurityDecision): Promise<void> {
    await this.writeEntry({
      auditId: randomUUID(),
      timestamp: new Date().toISOString(),
      eventType: 'security_decision',
      eventId: event.eventId,
      details: {
        decision: decision.decision,
        reason: decision.reason,
        rpcMethod: event.rpcMethod,
        riskLevel: event.riskLevel,
      },
      severity: decision.decision === 'deny' ? 'warning' : 'info',
    });
  }

  async logUserApproval(event: ExecutionEvent, approved: boolean): Promise<void> {
    await this.writeEntry({
      auditId: randomUUID(),
      timestamp: new Date().toISOString(),
      eventType: 'user_approval',
      eventId: event.eventId,
      details: {
        approved,
        rpcMethod: event.rpcMethod,
        toolName: event.normalized.toolName,
      },
      severity: 'info',
    });
  }

  async logError(event: ExecutionEvent, error: Error): Promise<void> {
    await this.writeEntry({
      auditId: randomUUID(),
      timestamp: new Date().toISOString(),
      eventType: 'error',
      eventId: event.eventId,
      details: {
        error: error.message,
        stack: error.stack,
        rpcMethod: event.rpcMethod,
      },
      severity: 'critical',
    });
  }

  private async writeEntry(entry: AuditEntry): Promise<void> {
    try {
      const pool = getPool();
      await pool.query(
        `INSERT INTO mcp_event (event_id, tenant_id, session_id, server_id, transport, direction, rpc_method, ts, raw_frame, normalized, risk_level, trace_id)
         VALUES ($1, 'audit', $2, 'audit-log', 'stdio', 'notification_in', $3, $4, $5, $6, $7, $8)`,
        [
          entry.auditId,
          'audit',
          `audit:${entry.eventType}`,
          entry.timestamp,
          JSON.stringify({ audit: entry }),
          JSON.stringify(entry.details),
          entry.severity === 'critical' ? 'destructive' : null,
          entry.eventId ?? entry.auditId,
        ]
      );
    } catch {
      console.error('[AuditLog] Failed to write audit entry:', entry.auditId);
    }
  }

  async queryAuditLog(options?: {
    eventType?: string;
    severity?: string;
    limit?: number;
  }): Promise<AuditEntry[]> {
    const pool = getPool();
    let query = `SELECT raw_frame FROM mcp_event WHERE server_id = 'audit-log'`;
    const params: unknown[] = [];

    if (options?.eventType) {
      params.push(options.eventType);
      query += ` AND rpc_method = 'audit:' || $${params.length}`;
    }

    params.push(options?.limit ?? 50);
    query += ` ORDER BY ts DESC LIMIT $${params.length}`;

    const result = await pool.query(query, params);
    return result.rows.map((row) => (row.raw_frame as { audit: AuditEntry }).audit);
  }
}
