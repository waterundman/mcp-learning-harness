import { getPool } from '@mcp-learning/proxy';
import type { ConceptNode, ConceptEdge, SubGraph } from './types.js';

export class GraphQuery {
  async prerequisiteClosure(conceptKey: string): Promise<string[]> {
    const pool = getPool();
    const visited = new Set<string>();
    const queue = [conceptKey];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);

      const result = await pool.query(
        `SELECT from_node FROM concept_edge
         WHERE tenant_id = 'default' AND to_node = $1 AND edge_type = 'requires' AND weight > 0`,
        [current]
      );

      for (const row of result.rows) {
        if (!visited.has(row.from_node)) {
          queue.push(row.from_node);
        }
      }
    }

    visited.delete(conceptKey);
    return Array.from(visited);
  }

  async distanceToGoal(fromKey: string, toKey: string): Promise<number> {
    const pool = getPool();
    const visited = new Map<string, number>();
    const queue: Array<[string, number]> = [[fromKey, 0]];

    while (queue.length > 0) {
      const [current, dist] = queue.shift()!;
      if (visited.has(current)) continue;
      visited.set(current, dist);

      if (current === toKey) return dist;

      const result = await pool.query(
        `SELECT to_node FROM concept_edge
         WHERE tenant_id = 'default' AND from_node = $1 AND edge_type IN ('requires', 'uses') AND weight > 0`,
        [current]
      );

      for (const row of result.rows) {
        if (!visited.has(row.to_node)) {
          queue.push([row.to_node, dist + 1]);
        }
      }
    }

    return Infinity;
  }

  async getSubGraph(conceptKey: string, depth: number = 2): Promise<SubGraph> {
    const pool = getPool();
    const nodes: ConceptNode[] = [];
    const edges: ConceptEdge[] = [];
    const visited = new Set<string>();
    const queue: Array<[string, number]> = [[conceptKey, 0]];

    while (queue.length > 0) {
      const [current, d] = queue.shift()!;
      if (visited.has(current) || d > depth) continue;
      visited.add(current);

      const nodeResult = await pool.query(
        `SELECT * FROM concept_node WHERE tenant_id = 'default' AND node_key = $1`,
        [current]
      );
      if (nodeResult.rows.length > 0) {
        const row = nodeResult.rows[0];
        nodes.push({
          nodeId: row.node_id,
          tenantId: row.tenant_id,
          nodeKey: row.node_key,
          nodeType: row.node_type,
          title: row.title,
          attrs: row.attrs,
          createdAt: row.created_at,
        });
      }

      const edgeResult = await pool.query(
        `SELECT * FROM concept_edge
         WHERE tenant_id = 'default' AND (from_node = $1 OR to_node = $1) AND weight > 0`,
        [current]
      );

      for (const edge of edgeResult.rows) {
        edges.push({
          edgeId: edge.edge_id,
          tenantId: edge.tenant_id,
          fromNode: edge.from_node,
          toNode: edge.to_node,
          edgeType: edge.edge_type,
          weight: parseFloat(edge.weight),
          evidenceEventId: edge.evidence_event_id,
          createdAt: edge.created_at,
        });

        const nextNode = edge.from_node === current ? edge.to_node : edge.from_node;
        if (!visited.has(nextNode) && d < depth) {
          queue.push([nextNode, d + 1]);
        }
      }
    }

    return { nodes, edges, rootKey: conceptKey, depth };
  }

  async getAllConcepts(): Promise<ConceptNode[]> {
    const pool = getPool();
    const result = await pool.query(
      `SELECT * FROM concept_node WHERE tenant_id = 'default' ORDER BY created_at DESC`
    );
    return result.rows.map((row) => ({
      nodeId: row.node_id,
      tenantId: row.tenant_id,
      nodeKey: row.node_key,
      nodeType: row.node_type,
      title: row.title,
      attrs: row.attrs,
      createdAt: row.created_at,
    }));
  }
}
