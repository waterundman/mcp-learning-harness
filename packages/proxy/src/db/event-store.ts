import { getPool } from './pool.js';
import type { ExecutionEvent, McpEventRow } from '../types.js';

export class EventStore {
  async insertEvent(event: ExecutionEvent): Promise<void> {
    const pool = getPool();
    await pool.query(
      `INSERT INTO mcp_event (event_id, tenant_id, session_id, server_id, transport, direction, rpc_method, request_id, task_id, parent_event_id, ts, raw_frame, normalized, risk_level, trace_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
      [
        event.eventId,
        'default',
        event.sessionId,
        event.serverId,
        event.transport,
        event.direction,
        event.rpcMethod,
        event.requestId,
        event.taskId,
        event.parentEventId,
        event.timestamp,
        JSON.stringify(event.rawFrame),
        JSON.stringify(event.normalized),
        event.riskLevel,
        event.traceId,
      ]
    );
  }

  async queryBySession(sessionId: string): Promise<ExecutionEvent[]> {
    const pool = getPool();
    const result = await pool.query<McpEventRow>(
      `SELECT * FROM mcp_event WHERE session_id = $1 ORDER BY ts ASC`,
      [sessionId]
    );
    return result.rows.map(this.rowToEvent);
  }

  async queryByMethod(rpcMethod: string): Promise<ExecutionEvent[]> {
    const pool = getPool();
    const result = await pool.query<McpEventRow>(
      `SELECT * FROM mcp_event WHERE rpc_method = $1 ORDER BY ts DESC LIMIT 100`,
      [rpcMethod]
    );
    return result.rows.map(this.rowToEvent);
  }

  async queryByTraceId(traceId: string): Promise<ExecutionEvent[]> {
    const pool = getPool();
    const result = await pool.query<McpEventRow>(
      `SELECT * FROM mcp_event WHERE trace_id = $1 ORDER BY ts ASC`,
      [traceId]
    );
    return result.rows.map(this.rowToEvent);
  }

  async getEventCount(): Promise<number> {
    const pool = getPool();
    const result = await pool.query(`SELECT COUNT(*) as count FROM mcp_event`);
    return parseInt(result.rows[0].count);
  }

  private rowToEvent(row: McpEventRow): ExecutionEvent {
    return {
      eventId: row.event_id,
      timestamp: row.ts.toISOString(),
      rpcMethod: row.rpc_method,
      serverId: row.server_id,
      requestId: row.request_id,
      taskId: row.task_id,
      parentEventId: row.parent_event_id,
      transport: row.transport,
      direction: row.direction,
      sessionId: row.session_id,
      traceId: row.trace_id,
      normalized: row.normalized,
      rawFrame: row.raw_frame,
      riskLevel: row.risk_level,
    };
  }
}
