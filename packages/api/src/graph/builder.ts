import { randomUUID } from 'node:crypto';
import { getPool } from '@mcp-learning/proxy';
import type { UpsertRequest, UpsertResult } from './types.js';

export class GraphBuilder {
  async upsert(request: UpsertRequest): Promise<UpsertResult> {
    const pool = getPool();
    let nodesCreated = 0;
    let nodesUpdated = 0;
    let edgesCreated = 0;
    let edgesSuperseded = 0;

    for (const node of request.nodes) {
      const existing = await pool.query(
        `SELECT node_id FROM concept_node WHERE tenant_id = 'default' AND node_key = $1`,
        [node.nodeKey]
      );

      if (existing.rows.length > 0) {
        await pool.query(
          `UPDATE concept_node SET title = $1, attrs = $2 WHERE node_id = $3`,
          [node.title, JSON.stringify(node.attrs ?? {}), existing.rows[0].node_id]
        );
        nodesUpdated++;
      } else {
        await pool.query(
          `INSERT INTO concept_node (node_id, tenant_id, node_key, node_type, title, attrs) VALUES ($1, 'default', $2, $3, $4, $5)`,
          [randomUUID(), node.nodeKey, node.nodeType, node.title, JSON.stringify(node.attrs ?? {})]
        );
        nodesCreated++;
      }
    }

    for (const edge of request.edges) {
      const superseded = await pool.query(
        `UPDATE concept_edge SET weight = 0
         WHERE tenant_id = 'default' AND from_node = $1 AND to_node = $2 AND edge_type = $3 AND weight > 0`,
        [edge.from, edge.to, edge.edgeType]
      );
      edgesSuperseded += superseded.rowCount ?? 0;

      await pool.query(
        `INSERT INTO concept_edge (edge_id, tenant_id, from_node, to_node, edge_type, weight, evidence_event_id)
         VALUES ($1, 'default', $2, $3, $4, $5, $6)`,
        [randomUUID(), edge.from, edge.to, edge.edgeType, edge.weight ?? 1.0, edge.evidenceEventId ?? null]
      );
      edgesCreated++;
    }

    return { nodesCreated, nodesUpdated, edgesCreated, edgesSuperseded };
  }

  async buildFromAction(action: {
    actionType: string;
    intent: string;
    objects: string[];
    parameters: Record<string, unknown>;
    riskLevel: string;
    serverFamily: string;
  }, terms: Array<{ surface: string; domain: string }>): Promise<UpsertRequest> {
    const nodes: UpsertRequest['nodes'] = [];
    const edges: UpsertRequest['edges'] = [];

    const actionKey = `action:${action.actionType}:${action.serverFamily}`;
    nodes.push({
      nodeKey: actionKey,
      nodeType: 'action',
      title: action.intent,
      attrs: { actionType: action.actionType, riskLevel: action.riskLevel },
    });

    for (const obj of action.objects) {
      const objKey = `object:${obj}`;
      nodes.push({
        nodeKey: objKey,
        nodeType: 'object',
        title: obj,
        attrs: {},
      });
      edges.push({ from: actionKey, to: objKey, edgeType: 'uses' });
    }

    for (const term of terms) {
      const termKey = `term:${term.surface}`;
      nodes.push({
        nodeKey: termKey,
        nodeType: 'term',
        title: term.surface,
        attrs: { domain: term.domain },
      });
      edges.push({ from: actionKey, to: termKey, edgeType: 'explains' });
    }

    if (action.riskLevel !== 'read') {
      const riskKey = `risk:${action.riskLevel}`;
      nodes.push({
        nodeKey: riskKey,
        nodeType: 'risk',
        title: `风险等级: ${action.riskLevel}`,
        attrs: { riskLevel: action.riskLevel },
      });
      edges.push({ from: actionKey, to: riskKey, edgeType: 'causes' });
    }

    return { nodes, edges };
  }
}
