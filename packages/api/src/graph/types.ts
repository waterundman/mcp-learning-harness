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

export interface UpsertRequest {
  nodes: Array<{
    nodeKey: string;
    nodeType: NodeType;
    title: string;
    attrs?: Record<string, unknown>;
  }>;
  edges: Array<{
    from: string;
    to: string;
    edgeType: EdgeType;
    weight?: number;
    evidenceEventId?: string;
  }>;
}

export interface UpsertResult {
  nodesCreated: number;
  nodesUpdated: number;
  edgesCreated: number;
  edgesSuperseded: number;
}
