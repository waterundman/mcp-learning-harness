# MCP Learning Harness

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/waterundman/mcp-learning-harness)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)

Ein lernfähiges Middleware für MCP-Tool-Aufrufe — übersetzt AI-Agent-Operationen in erlernbares Wissen.

[中文](./README.md) | [English](./README-en.md) | [日本語](./README-ja.md)

---

## Einführung

MCP Learning Harness sitzt zwischen AI Agents (Cursor, Claude Desktop) und MCP Servern (Blender, GitHub usw.) und fängt Tool-Aufrufe in Echtzeit ab, um sie in verständliches Wissen zu übersetzen.

```
AI Agent ──→ MCP Learning Proxy ──→ MCP Server
                  │
                  ▼
           Web Dashboard (:3000)
           Begriffe · Graphen · Können · Coaching
```

### Hauptfunktionen

| Funktion | Beschreibung |
|----------|--------------|
| **Echtzeit-Abfangung** | MCP JSON-RPC-Nachrichten erfassen und in semantische Aktionen übersetzen |
| **Terminologie** | L1-L4 geschichtete Erklärungen (Konzept → Analogie → Parameter → Interna) |
| **Wissensgraph** | Konzeptabhängigkeiten visualisieren, automatische Wissensverfolgung |
| **Könnensverfolgung** | BKT-basiertes Wissenstracing mit graph-bewusster Propagation |
| **Coaching** | Echtzeit-Feedback, angepasst an Benutzerniveau (Anfänger/Fortgeschritten/Experte) |
| **Sicherheit** | DOMPurify-Bereinigung + Genehmigungstor + Prüfprotokoll |
| **Konfigurationsgesteuert** | YAML-Konfiguration für beliebige MCP Server, mit Auto-Erkennung |
| **Multi-LLM-Routing** | OpenAI / Anthropic / Lokales Modell |

---

## Schnellstart

### Voraussetzungen

| Abhängigkeit | Version | Link |
|--------------|---------|------|
| Node.js | 18+ | [Download](https://nodejs.org/) |
| Docker Desktop | Aktuell | [Download](https://www.docker.com/products/docker-desktop/) |

### Installation

```bash
git clone https://github.com/waterundman/mcp-learning-harness.git
cd mcp-learning-harness
npm install
```

### Starten

```bash
# Ein-Klick-Start (Docker + API + Proxy + Frontend)
npm start

# Ohne automatische Browseröffnung
npm run start:no-browser

# Docker überspringen (bestehende Datenbank erforderlich)
npm run start:no-docker
```

Das Startskript führt automatisch aus:
1. Node.js und Docker prüfen
2. PostgreSQL + NATS + Redis starten
3. API-Server starten (:4500)
4. MCP Proxy starten
5. Frontend starten (:3000)
6. Browser öffnen

---

## Ports

| Port | Dienst | Beschreibung |
|------|--------|--------------|
| 3000 | Frontend (Next.js) | Web-Oberfläche |
| 4500 | API (Fastify + Socket.IO) | Backend-API + Echtzeit-Push |
| 5432 | PostgreSQL + pgvector | Ereignisspeicher + Vektorsuche |
| 4222 | NATS JetStream | Nachrichtenbus |
| 6379 | Redis | Cache |

---

## Projektstruktur

```
mcp-learning-harness/
├── packages/
│   ├── web/                    # Frontend (Next.js 15 + React 19)
│   │   ├── src/app/            # Seitenrouten
│   │   ├── src/components/     # 16 UI-Komponenten
│   │   ├── src/hooks/          # 5 React-Hooks
│   │   └── src/lib/            # Coach-Engine / Wissenstracer / Konzept-Speicher
│   ├── api/                    # API-Server (Fastify 5 + Socket.IO)
│   │   ├── src/routes/         # 6 REST-Routengruppen
│   │   ├── src/graph/          # Wissensgraph-Engine
│   │   ├── src/planner/        # BKT-Lernplaner
│   │   └── src/quiz/           # Quiz-Generierung & Bewertung
│   ├── proxy/                  # MCP-Proxy-Schicht (Kern-Engine)
│   │   ├── src/pipeline.ts     # 5-Stufen-Verarbeitungspipeline
│   │   ├── src/config/         # Konfigurationssystem + Auto-Erkennung
│   │   ├── src/security/       # Sicherheit (DOMPurify + Genehmigungstor)
│   │   ├── src/interpreter/    # Aktionsinterpreter (Regeln + LLM-Fallback)
│   │   ├── src/term-scanner/   # Begriffsscanner + Wörterbücher
│   │   ├── src/llm/            # LLM-Routing (OpenAI/Anthropic/Lokal)
│   │   └── src/transport/      # Transport-Adapter (Stdio/HTTP)
│   └── shared/                 # Geteilte Typdefinitionen
├── configs/                    # MCP-Server-YAML-Konfigurationen
├── scripts/                    # Ein-Klick-Startskripte
├── tests/                      # End-to-End-Tests
└── docker-compose.yml          # Infrastruktur
```

---

## Konfigurationsgesteuerte Anpassung

### Auto-Erkennung (30 Sekunden für beliebigen MCP Server)

```bash
npm run mcp -- discover --command npx --args "-y,@modelcontextprotocol/server-memory" --id memory
```

Liest automatisch die `tools/list` des MCP Servers, erkennt Tool-Typen, Risikostufen und Betriebsabsichten und generiert eine YAML-Konfiguration.

### Manuelle Konfiguration

```bash
# Konfigurierte Server auflisten
npm run mcp -- list

# Konfigurationsdateien validieren
npm run mcp -- validate
```

### YAML-Konfigurationsformat

```yaml
server:
  id: my-server
  name: "Mein Server"
  command: npx
  args: ["-y", "@my/mcp-server"]
  transport: stdio
  enabled: true

tools:
  my_tool:
    actionType: read          # create/read/update/delete/configure/debug/list/search
    intent: "Tool-Beschreibung"
    risk: read                # read/write/destructive/credentialed
    extractObjects: ["arguments.path"]
    confidence: 0.90

terms:
  concept:
    l1: "Einsatzdefinition"
    l2: "Analogie-Erklärung"
    l3: "Technische Parameter"
    l4: "Interne Prinzipien"

security:
  riskPolicies:
    - level: read
      autoApprove: true
```

### Integrierte Konfigurationen

| Server | Tools | Beschreibung |
|--------|-------|--------------|
| filesystem | 8 | Dateisystemoperationen |
| github | 8 | GitHub Repos/Issues/PRs |
| postgres | 3 | PostgreSQL-Datenbank |
| unity | 38 | Unity Editor vollständig |

---

## Frontend

### 7 Tabs

| Tab | Funktion |
|-----|----------|
| Operationen | MCP-Ereignisstrom + Coaching-Nachrichten |
| Blender | Blender-Szenenbaum + Operationspanel |
| GitHub | GitHub-Operationsüberwachung |
| Wissensgraph | Konzeptabhängigkeitsvisualisierung (Cytoscape.js) |
| Quiz | Automatisch generierte Konzept-Quizze |
| Teach-Back | AI als Schüler, Benutzer lehrt |
| LLM-Router | LLM-Anbieter-Konfiguration und Status |

### Coaching-System

```
💡 Erstmalige Verwendung von execute_blender_code
⚠️ Dies ist eine zerstörerische Operation. Bestätigen Sie zuerst
❓ Kennen Sie den Unterschied zwischen execute_blender_code und get_scene_info?
📌 Sie haben 3 Mal hintereinander gelesen. Versuchen Sie eine Änderung?
```

---

## Sicherheit

### Umgebungsvariablen

| Variable | Standard | Beschreibung |
|----------|----------|--------------|
| `ALLOWED_ORIGINS` | `http://localhost:3000` | CORS-Whitelist (kommagetrennt) |
| `MCP_API_KEY` | *(nicht gesetzt)* | Socket-Authentifizierungsschlüssel (nicht gesetzt = Auth überspringen) |
| `API_PORT` | `4500` | API-Port |
| `MCP_CONFIGS_DIR` | `./configs` | Konfigurationsverzeichnis |

### Sicherheitsebenen

| Ebene | Funktion | Implementierung |
|-------|----------|-----------------|
| Eingabebereinigung | XSS / Tool Poisoning Verhinderung | DOMPurify |
| Genehmigungstor | Risikobasierte Genehmigung | PermissionGate |
| Socket-Auth | API-Key-Verifizierung | auth.ts |
| Ereignisvalidierung | Schema-Validierung | Zod |
| Prüfprotokoll | Operationsaufzeichnung | AuditLog |

---

## Tests

```bash
# Alle Tests ausführen
npm test

# Watch-Modus
npm run test:watch

# Typprüfung
npm run typecheck

# Linting
npm run lint
```

---

## Technologie-Stack

| Schicht | Technologie |
|---------|-------------|
| Frontend | Next.js 15, React 19, Tailwind CSS 4.3, Cytoscape.js, xyflow, Framer Motion |
| Backend | Fastify 5, Socket.IO 4.7, PostgreSQL + pgvector, NATS JetStream, Redis |
| Proxy | @modelcontextprotocol/sdk, Zod, DOMPurify |
| LLM | OpenAI API, Anthropic API, Lokale Modelle |
| Tests | Vitest, Playwright |
| Build | TypeScript 5.5, ESLint 9, npm workspaces |

---

## Entwicklung

```bash
# Entwicklungsmodus (alle Dienste)
npm run dev

# Einzelne Dienste
npm run dev:api      # API-Server
npm run dev:web      # Frontend
npm run dev:proxy    # MCP Proxy

# Docker-Verwaltung
npm run docker:up    # Infrastruktur starten
npm run docker:down  # Stoppen
npm run docker:reset # Daten zurücksetzen
```

---

## Lizenz

MIT License - siehe [LICENSE](LICENSE)

---

## Links

- [MCP-Protokoll](https://modelcontextprotocol.io/)
- [Blender MCP](https://github.com/ahujasid/blender-mcp)
- [Unity MCP](https://npm.im/unity-mcp)
- [Probleme melden](https://github.com/waterundman/mcp-learning-harness/issues)
