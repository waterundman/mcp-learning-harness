-- MCP Learning Harness — 数据库 Schema
-- 基于 deep-research-report.md §数据模型与存储方案

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS mcp_event (
  event_id UUID PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  session_id UUID NOT NULL,
  server_id TEXT NOT NULL,
  transport TEXT NOT NULL CHECK (transport IN ('stdio', 'streamable_http')),
  direction TEXT NOT NULL,
  rpc_method TEXT NOT NULL,
  request_id TEXT NULL,
  task_id TEXT NULL,
  parent_event_id UUID NULL,
  ts TIMESTAMPTZ NOT NULL DEFAULT now(),
  raw_frame JSONB NOT NULL,
  normalized JSONB NOT NULL,
  risk_level TEXT NULL,
  trace_id TEXT NULL
);

CREATE TABLE IF NOT EXISTS action_semantic (
  action_id UUID PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES mcp_event(event_id),
  action_type TEXT NOT NULL,
  intent TEXT NOT NULL,
  objects JSONB NOT NULL,
  parameters JSONB NOT NULL,
  confidence NUMERIC(4,3) NOT NULL,
  server_family TEXT NOT NULL DEFAULT 'unknown',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS concept_node (
  node_id UUID PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  node_key TEXT NOT NULL,
  node_type TEXT NOT NULL CHECK (node_type IN ('action', 'object', 'term', 'concept', 'risk', 'exercise')),
  title TEXT NOT NULL,
  attrs JSONB NOT NULL DEFAULT '{}'::jsonb,
  embedding vector(1536),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, node_key)
);

CREATE TABLE IF NOT EXISTS concept_edge (
  edge_id UUID PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  from_node UUID NOT NULL REFERENCES concept_node(node_id),
  to_node UUID NOT NULL REFERENCES concept_node(node_id),
  edge_type TEXT NOT NULL CHECK (edge_type IN ('requires', 'uses', 'causes', 'explains', 'validated_by', 'fails_with')),
  weight NUMERIC(5,4) NOT NULL DEFAULT 1.0,
  evidence_event_id UUID NULL REFERENCES mcp_event(event_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS learner_state (
  tenant_id TEXT NOT NULL DEFAULT 'default',
  user_id TEXT NOT NULL,
  concept_key TEXT NOT NULL,
  mastery NUMERIC(5,4) NOT NULL DEFAULT 0.0,
  exposure_count INT NOT NULL DEFAULT 0,
  success_count INT NOT NULL DEFAULT 0,
  failure_count INT NOT NULL DEFAULT 0,
  last_practiced_at TIMESTAMPTZ NULL,
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (tenant_id, user_id, concept_key)
);

CREATE TABLE IF NOT EXISTS quiz_attempt (
  attempt_id UUID PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  user_id TEXT NOT NULL,
  concept_key TEXT NOT NULL,
  question JSONB NOT NULL,
  answer JSONB NULL,
  score NUMERIC(5,4) NULL,
  reviewed_at TIMESTAMPTZ NULL
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_mcp_event_session_ts ON mcp_event (session_id, ts DESC);
CREATE INDEX IF NOT EXISTS idx_mcp_event_rpc_method ON mcp_event (rpc_method);
CREATE INDEX IF NOT EXISTS idx_mcp_event_raw_frame_gin ON mcp_event USING GIN (raw_frame);
CREATE INDEX IF NOT EXISTS idx_concept_node_embedding_hnsw ON concept_node USING hnsw (embedding vector_cosine_ops);
