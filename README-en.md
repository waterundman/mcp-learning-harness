# MCP Learning Harness

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/waterundman/mcp-learning-harness)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)

A learning middleware for MCP tool calls — translates AI Agent operations into human-readable knowledge.

[中文](./README.md) | [日本語](./README-ja.md) | [Deutsch](./README-de.md)

---

## Introduction

MCP Learning Harness sits between AI Agents (Cursor, Claude Desktop) and MCP Servers (Blender, GitHub, etc.), intercepting tool calls in real time and translating them into understandable knowledge.

```
AI Agent ──→ MCP Learning Proxy ──→ MCP Server
                  │
                  ▼
           Web Dashboard (:3000)
           Terms · Graphs · Mastery · Coaching
```

### Key Features

| Feature | Description |
|---------|-------------|
| **Real-time Interception** | Capture MCP JSON-RPC messages, translate into semantic actions |
| **Terminology** | L1-L4 layered explanations (concept → analogy → parameters → internals) |
| **Knowledge Graph** | Concept dependency visualization, automatic knowledge tracking |
| **Mastery Tracking** | BKT-based knowledge tracing with graph-aware propagation |
| **Coaching** | Real-time feedback adapting to user level (beginner/intermediate/expert) |
| **Security** | DOMPurify sanitization + permission gating + audit logging |
| **Config-driven** | YAML config for any MCP Server, with auto-discovery |
| **Multi-LLM Routing** | OpenAI / Anthropic / Local model support |

---

## Quick Start

### Prerequisites

| Dependency | Version | Link |
|------------|---------|------|
| Node.js | 18+ | [Download](https://nodejs.org/) |
| Docker Desktop | Latest | [Download](https://www.docker.com/products/docker-desktop/) |

### Installation

```bash
git clone https://github.com/waterundman/mcp-learning-harness.git
cd mcp-learning-harness
npm install
```

### Launch

```bash
# One-click start (Docker + API + Proxy + Frontend)
npm start

# Without auto-opening browser
npm run start:no-browser

# Skip Docker (requires existing database)
npm run start:no-docker
```

The startup script automatically:
1. Checks Node.js and Docker
2. Starts PostgreSQL + NATS + Redis
3. Starts API server (:4500)
4. Starts MCP Proxy
5. Starts frontend (:3000)
6. Opens browser

---

## Ports

| Port | Service | Description |
|------|---------|-------------|
| 3000 | Frontend (Next.js) | Web UI |
| 4500 | API (Fastify + Socket.IO) | Backend API + real-time push |
| 5432 | PostgreSQL + pgvector | Event storage + vector search |
| 4222 | NATS JetStream | Message bus |
| 6379 | Redis | Cache |

---

## Project Structure

```
mcp-learning-harness/
├── packages/
│   ├── web/                    # Frontend (Next.js 15 + React 19)
│   │   ├── src/app/            # Page routes
│   │   ├── src/components/     # 16 UI components
│   │   ├── src/hooks/          # 5 React hooks
│   │   └── src/lib/            # Coach engine / Knowledge tracer / Concept store
│   ├── api/                    # API server (Fastify 5 + Socket.IO)
│   │   ├── src/routes/         # 6 REST route groups
│   │   ├── src/graph/          # Knowledge graph engine
│   │   ├── src/planner/        # BKT learning planner
│   │   └── src/quiz/           # Quiz generation & evaluation
│   ├── proxy/                  # MCP proxy layer (core engine)
│   │   ├── src/pipeline.ts     # 5-stage processing pipeline
│   │   ├── src/config/         # Config system + auto-discovery
│   │   ├── src/security/       # Security (DOMPurify + permission gate)
│   │   ├── src/interpreter/    # Action interpreter (rules + LLM fallback)
│   │   ├── src/term-scanner/   # Term scanner + dictionaries
│   │   ├── src/llm/            # LLM routing (OpenAI/Anthropic/Local)
│   │   └── src/transport/      # Transport adapters (Stdio/HTTP)
│   └── shared/                 # Shared type definitions
├── configs/                    # MCP Server YAML configs
├── scripts/                    # One-click startup scripts
├── tests/                      # End-to-end tests
└── docker-compose.yml          # Infrastructure
```

---

## Config-Driven Adaptation

### Auto-discovery (30 seconds to onboard any MCP Server)

```bash
npm run mcp -- discover --command npx --args "-y,@modelcontextprotocol/server-memory" --id memory
```

Automatically reads the MCP Server's `tools/list`, infers tool types, risk levels, and operation intents, then generates a YAML config.

### Manual Configuration

```bash
# List configured servers
npm run mcp -- list

# Validate config files
npm run mcp -- validate
```

### YAML Config Format

```yaml
server:
  id: my-server
  name: "My Server"
  command: npx
  args: ["-y", "@my/mcp-server"]
  transport: stdio
  enabled: true

tools:
  my_tool:
    actionType: read          # create/read/update/delete/configure/debug/list/search
    intent: "Tool description"
    risk: read                # read/write/destructive/credentialed
    extractObjects: ["arguments.path"]
    confidence: 0.90

terms:
  concept:
    l1: "One-sentence definition"
    l2: "Analogy explanation"
    l3: "Technical parameters"
    l4: "Underlying principles"

security:
  riskPolicies:
    - level: read
      autoApprove: true
```

### Built-in Configs

| Server | Tools | Description |
|--------|-------|-------------|
| filesystem | 8 | File system operations |
| github | 8 | GitHub repos/Issues/PRs |
| postgres | 3 | PostgreSQL database |
| unity | 38 | Unity Editor full features |

---

## Frontend

### 7 Tabs

| Tab | Function |
|-----|----------|
| Operations | MCP event flow + coaching messages |
| Blender | Blender scene tree + operation panel |
| GitHub | GitHub operation monitoring |
| Knowledge Graph | Concept dependency visualization (Cytoscape.js) |
| Quiz | Auto-generated concept quizzes |
| Teach-Back | AI as student, user teaches |
| LLM Router | LLM provider config and status |

### Coaching System

```
💡 First time using execute_blender_code
⚠️ This is a destructive operation, confirm first
❓ Do you know the difference between execute_blender_code and get_scene_info?
📌 You've read 3 times in a row, try a modification?
```

---

## Security

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `ALLOWED_ORIGINS` | `http://localhost:3000` | CORS whitelist (comma-separated) |
| `MCP_API_KEY` | *(unset)* | Socket auth key (unset = skip auth) |
| `API_PORT` | `4500` | API port |
| `MCP_CONFIGS_DIR` | `./configs` | Config directory |

### Security Layers

| Layer | Function | Implementation |
|-------|----------|----------------|
| Input Sanitization | XSS / Tool Poisoning prevention | DOMPurify |
| Permission Gate | Risk-based approval | PermissionGate |
| Socket Auth | API Key verification | auth.ts |
| Event Validation | Schema validation | Zod |
| Audit Log | Operation recording | AuditLog |

---

## Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Type check
npm run typecheck

# Lint
npm run lint
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 15, React 19, Tailwind CSS 4.3, Cytoscape.js, xyflow, Framer Motion |
| Backend | Fastify 5, Socket.IO 4.7, PostgreSQL + pgvector, NATS JetStream, Redis |
| Proxy | @modelcontextprotocol/sdk, Zod, DOMPurify |
| LLM | OpenAI API, Anthropic API, Local models |
| Testing | Vitest, Playwright |
| Build | TypeScript 5.5, ESLint 9, npm workspaces |

---

## Development

```bash
# Development mode (all services)
npm run dev

# Individual services
npm run dev:api      # API server
npm run dev:web      # Frontend
npm run dev:proxy    # MCP Proxy

# Docker management
npm run docker:up    # Start infrastructure
npm run docker:down  # Stop
npm run docker:reset # Reset data
```

---

## License

MIT License - see [LICENSE](LICENSE)

---

## Links

- [MCP Protocol](https://modelcontextprotocol.io/)
- [Blender MCP](https://github.com/ahujasid/blender-mcp)
- [Unity MCP](https://npm.im/unity-mcp)
- [Issues](https://github.com/waterundman/mcp-learning-harness/issues)
