# MCP Learning Harness

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/waterundman/mcp-learning-harness)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)

MCP 工具调用的学习型中间层 — 把 AI Agent 的操作转译为可学习的知识。

[English](./README-en.md) | [日本語](./README-ja.md) | [Deutsch](./README-de.md)

---

## 简介

MCP Learning Harness 位于 AI Agent（如 Cursor、Claude Desktop）和 MCP Server（如 Blender、GitHub）之间，实时拦截工具调用并翻译为人类可懂的知识。

```
AI Agent ──→ MCP Learning Proxy ──→ MCP Server
                  │
                  ▼
           Web Dashboard (:3000)
           术语 · 图谱 · 掌握度 · 教练反馈
```

### 核心功能

| 功能 | 说明 |
|------|------|
| **实时拦截** | 捕获 MCP JSON-RPC 消息，转译为操作语义 |
| **术语解释** | L1-L4 分层解释专业术语（概念→类比→参数→原理） |
| **知识图谱** | 概念依赖可视化，自动追踪知识关联 |
| **掌握度追踪** | 基于 BKT 的知识追踪模型，图结构感知传播 |
| **教练反馈** | 实时教练消息，自适应用户水平（新手/进阶/专家） |
| **安全审计** | DOMPurify 清洗 + 权限门控 + 审计日志 |
| **配置驱动** | YAML 配置接入任意 MCP Server，支持自动发现 |
| **多 LLM 路由** | 支持 OpenAI / Anthropic / 本地模型 |

---

## 快速开始

### 前置条件

| 依赖 | 版本 | 说明 |
|------|------|------|
| Node.js | 18+ | [下载](https://nodejs.org/) |
| Docker Desktop | 最新 | [下载](https://www.docker.com/products/docker-desktop/) |

### 安装

```bash
git clone https://github.com/waterundman/mcp-learning-harness.git
cd mcp-learning-harness
npm install
```

### 启动

```bash
# 一键启动（Docker + API + Proxy + 前端）
npm start

# 不自动打开浏览器
npm run start:no-browser

# 跳过 Docker（需要已有数据库）
npm run start:no-docker
```

启动脚本自动执行：
1. 检查 Node.js 和 Docker
2. 启动 PostgreSQL + NATS + Redis
3. 启动 API 服务器 (:4500)
4. 启动 MCP Proxy
5. 启动前端 (:3000)
6. 打开浏览器

---

## 端口说明

| 端口 | 服务 | 说明 |
|------|------|------|
| 3000 | 前端 (Next.js) | Web UI 界面 |
| 4500 | API (Fastify + Socket.IO) | 后端 API + 实时推送 |
| 5432 | PostgreSQL + pgvector | 事件存储 + 向量搜索 |
| 4222 | NATS JetStream | 消息总线 |
| 6379 | Redis | 缓存 |

---

## 项目结构

```
mcp-learning-harness/
├── packages/
│   ├── web/                    # 前端 (Next.js 15 + React 19)
│   │   ├── src/app/            # 页面路由
│   │   ├── src/components/     # 16 个 UI 组件
│   │   ├── src/hooks/          # 5 个 React Hooks
│   │   └── src/lib/            # 教练引擎 / 知识追踪 / 概念存储
│   ├── api/                    # API 服务器 (Fastify 5 + Socket.IO)
│   │   ├── src/routes/         # 6 组 REST 路由
│   │   ├── src/graph/          # 知识图谱引擎
│   │   ├── src/planner/        # BKT 学习规划
│   │   └── src/quiz/           # 测验生成与评估
│   ├── proxy/                  # MCP 代理层 (核心引擎)
│   │   ├── src/pipeline.ts     # 5 阶段处理管线
│   │   ├── src/config/         # 配置系统 + 自动发现
│   │   ├── src/security/       # 安全层 (DOMPurify + 权限门控)
│   │   ├── src/interpreter/    # 动作解释器 (规则 + LLM 回退)
│   │   ├── src/term-scanner/   # 术语扫描器 + 词典
│   │   ├── src/llm/            # LLM 路由 (OpenAI/Anthropic/Local)
│   │   └── src/transport/      # 传输适配器 (Stdio/HTTP)
│   └── shared/                 # 共享类型定义
├── configs/                    # MCP Server YAML 配置
├── scripts/                    # 一键启动脚本
├── tests/                      # 端到端测试
└── docker-compose.yml          # 基础设施
```

---

## 配置驱动适配

### 自动发现（30秒接入任意 MCP Server）

```bash
npm run mcp -- discover --command npx --args "-y,@modelcontextprotocol/server-memory" --id memory
```

自动读取 MCP Server 的 `tools/list`，推断工具类型、风险等级、操作意图，生成 YAML 配置。

### 手动配置

```bash
# 列出已配置的 Server
npm run mcp -- list

# 验证配置文件
npm run mcp -- validate
```

### YAML 配置格式

```yaml
server:
  id: my-server
  name: "我的 Server"
  command: npx
  args: ["-y", "@my/mcp-server"]
  transport: stdio
  enabled: true

tools:
  my_tool:
    actionType: read          # create/read/update/delete/configure/debug/list/search
    intent: "工具功能描述"
    risk: read                # read/write/destructive/credentialed
    extractObjects: ["arguments.path"]
    confidence: 0.90

terms:
  concept:
    l1: "一句话概念定义"
    l2: "类比说明"
    l3: "技术参数"
    l4: "底层原理"

security:
  riskPolicies:
    - level: read
      autoApprove: true
```

### 预置配置

| Server | 工具数 | 说明 |
|--------|--------|------|
| filesystem | 8 | 文件系统操作 |
| github | 8 | GitHub 仓库/Issue/PR |
| postgres | 3 | PostgreSQL 数据库 |
| unity | 38 | Unity Editor 全功能 |

---

## 前端界面

### 7 个标签页

| 标签 | 功能 |
|------|------|
| 操作流 | MCP 事件流 + 教练消息 |
| Blender | Blender 场景树 + 操作面板 |
| GitHub | GitHub 操作监控 |
| 知识图谱 | 概念依赖可视化 (Cytoscape.js) |
| 测验 | 自动生成的概念测验 |
| 教学 | AI 当学生，用户来教 |
| LLM路由 | LLM 提供商配置和状态 |

### 教练消息系统

```
💡 首次使用 execute_blender_code
⚠️ 这是破坏性操作，建议先确认
❓ 你知道 execute_blender_code 和 get_scene_info 的区别吗？
📌 你已经连续读取了 3 次，要不要试试修改操作？
```

---

## 安全配置

### 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `ALLOWED_ORIGINS` | `http://localhost:3000` | CORS 白名单（逗号分隔） |
| `MCP_API_KEY` | *(未设置)* | Socket 认证密钥（未设置=跳过认证） |
| `API_PORT` | `4500` | API 端口 |
| `MCP_CONFIGS_DIR` | `./configs` | 配置文件目录 |

### 安全层级

| 层级 | 功能 | 实现 |
|------|------|------|
| 输入清洗 | 防 XSS / Tool Poisoning | DOMPurify |
| 权限门控 | 风险分级审批 | PermissionGate |
| Socket 认证 | API Key 验证 | auth.ts |
| 事件验证 | Schema 校验 | Zod |
| 审计日志 | 操作记录 | AuditLog |

---

## 测试

```bash
# 运行所有测试
npm test

# 监听模式
npm run test:watch

# 类型检查
npm run typecheck

# 代码检查
npm run lint
```

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Next.js 15, React 19, Tailwind CSS 4.3, Cytoscape.js, xyflow, Framer Motion |
| 后端 | Fastify 5, Socket.IO 4.7, PostgreSQL + pgvector, NATS JetStream, Redis |
| 代理 | @modelcontextprotocol/sdk, Zod, DOMPurify |
| LLM | OpenAI API, Anthropic API, 本地模型 |
| 测试 | Vitest, Playwright |
| 构建 | TypeScript 5.5, ESLint 9, npm workspaces |

---

## 开发

```bash
# 开发模式（所有服务）
npm run dev

# 单独启动
npm run dev:api      # API 服务器
npm run dev:web      # 前端
npm run dev:proxy    # MCP Proxy

# Docker 管理
npm run docker:up    # 启动基础设施
npm run docker:down  # 停止
npm run docker:reset # 重置数据
```

---

## 许可证

MIT License - 详见 [LICENSE](LICENSE)

---

## 相关链接

- [MCP 协议文档](https://modelcontextprotocol.io/)
- [Blender MCP](https://github.com/ahujasid/blender-mcp)
- [Unity MCP](https://npm.im/unity-mcp)
- [问题反馈](https://github.com/waterundman/mcp-learning-harness/issues)
