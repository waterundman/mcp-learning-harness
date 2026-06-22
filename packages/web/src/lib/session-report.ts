import type { ExecutionEvent, CanonicalAction, TermCandidate, RiskLevel } from './types';
import type { CoachMessage } from './coach-engine';
import { getCoachIcon } from './coach-engine';

// ── 接口定义 ──

export interface SessionReportSummary {
  serverId: string;
  duration: string;
  totalOps: number;
  riskBreakdown: Record<string, number>;
  newTerms: number;
}

export interface TimelineEntry {
  time: string;
  action: string;
  risk: string;
  coachNote?: string;
}

export interface MasteryChange {
  concept: string;
  before: number;
  after: number;
}

export interface SessionLearning {
  conceptsLearned: string[];
  weakPoints: string[];
  masteryChanges: MasteryChange[];
}

export interface NextStep {
  task: string;
  reason: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface SessionReport {
  summary: SessionReportSummary;
  timeline: TimelineEntry[];
  learning: SessionLearning;
  nextSteps: NextStep[];
  markdown: string;
}

// ── 辅助函数 ──

function extractToolName(event: ExecutionEvent): string {
  const method = event.rpcMethod ?? '';
  if (method.startsWith('tools/call/')) return method.slice('tools/call/'.length);
  if (method === 'tools/call') {
    const name = event.normalized?.toolName ?? event.normalized?.name;
    if (typeof name === 'string') return name;
  }
  const name = event.normalized?.toolName ?? event.normalized?.name;
  if (typeof name === 'string') return name;
  return method;
}

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) return `${minutes}分${remainingSeconds}秒`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}时${remainingMinutes}分`;
}

function getRiskLabel(risk: RiskLevel | null): string {
  if (!risk) return '无';
  const labels: Record<RiskLevel, string> = {
    read: '读取',
    write: '写入',
    destructive: '破坏性',
    credentialed: '凭证',
  };
  return labels[risk] ?? risk;
}

function analyzeWeakPoints(events: ExecutionEvent[], coachMessages: CoachMessage[]): string[] {
  const weakPoints: string[] = [];
  const warningCount = coachMessages.filter((m) => m.type === 'warning').length;
  if (warningCount >= 3) {
    weakPoints.push('高风险操作频繁，建议加强安全意识');
  }

  const toolCounts: Record<string, number> = {};
  for (const e of events) {
    const tool = extractToolName(e);
    toolCounts[tool] = (toolCounts[tool] ?? 0) + 1;
  }
  const overusedTools = Object.entries(toolCounts).filter(([, count]) => count > 5);
  if (overusedTools.length > 0) {
    weakPoints.push(`过度依赖: ${overusedTools.map(([t]) => t).join(', ')}`);
  }

  const questionMessages = coachMessages.filter((m) => m.type === 'question');
  if (questionMessages.length > 0) {
    weakPoints.push('教练提问较多，部分概念可能需要巩固');
  }

  return weakPoints;
}

function generateNextSteps(
  events: ExecutionEvent[],
  terms: TermCandidate[],
  weakPoints: string[],
): NextStep[] {
  const steps: NextStep[] = [];
  const usedTools = new Set(events.map((e) => extractToolName(e)));

  if (weakPoints.length > 0) {
    steps.push({
      task: '复习教练警告相关的操作',
      reason: '会话中出现多次警告，需要巩固安全知识',
      difficulty: 'easy',
    });
  }

  if (terms.length > 0) {
    steps.push({
      task: `学习新术语: ${terms.slice(0, 3).map((t) => t.surface).join(', ')}`,
      reason: '本次会话发现了新概念',
      difficulty: 'medium',
    });
  }

  if (usedTools.has('execute_blender_code') && !usedTools.has('get_scene_info')) {
    steps.push({
      task: '练习使用 get_scene_info 配合 execute_blender_code',
      reason: '读写操作配合使用是良好实践',
      difficulty: 'easy',
    });
  }

  if (events.length > 10) {
    steps.push({
      task: '尝试使用未涉及的工具类型',
      reason: '扩展工具使用范围',
      difficulty: 'medium',
    });
  }

  steps.push({
    task: '回顾本次会话的操作时间线',
    reason: '巩固学习成果',
    difficulty: 'easy',
  });

  return steps.slice(0, 5);
}

// ── 报告生成 ──

function buildSummary(
  events: ExecutionEvent[],
  terms: TermCandidate[],
  durationMs: number,
): SessionReportSummary {
  const serverIdArray: string[] = [];
  const serverIdSet = new Set<string>();
  for (const e of events) {
    if (!serverIdSet.has(e.serverId)) {
      serverIdSet.add(e.serverId);
      serverIdArray.push(e.serverId);
    }
  }
  const riskBreakdown: Record<string, number> = {};
  for (const e of events) {
    if (e.riskLevel) {
      riskBreakdown[e.riskLevel] = (riskBreakdown[e.riskLevel] ?? 0) + 1;
    }
  }

  return {
    serverId: serverIdArray.join(', ') || '未知',
    duration: formatDuration(durationMs),
    totalOps: events.length,
    riskBreakdown,
    newTerms: terms.length,
  };
}

function buildTimeline(
  events: ExecutionEvent[],
  coachMessages: CoachMessage[],
): TimelineEntry[] {
  const messageMap = new Map<string, CoachMessage>();
  for (const msg of coachMessages) {
    messageMap.set(msg.eventId, msg);
  }

  return events.slice(0, 50).map((e) => {
    const toolName = extractToolName(e);
    const msg = messageMap.get(e.eventId);
    return {
      time: new Date(e.timestamp).toLocaleTimeString(),
      action: toolName,
      risk: getRiskLabel(e.riskLevel),
      coachNote: msg ? `${getCoachIcon(msg.type)} ${msg.content}` : undefined,
    };
  });
}

function buildLearning(
  terms: TermCandidate[],
  coachMessages: CoachMessage[],
  events: ExecutionEvent[],
): SessionLearning {
  const conceptsLearned = terms.map((t) => t.surface);
  const weakPoints = analyzeWeakPoints(events, coachMessages);

  const masteryChanges: MasteryChange[] = terms.map((t) => ({
    concept: t.surface,
    before: 0,
    after: Math.round(t.confidence * 100),
  }));

  return { conceptsLearned, weakPoints, masteryChanges };
}

function buildMarkdown(report: Omit<SessionReport, 'markdown'>): string {
  const today = new Date().toISOString().split('T')[0];

  let md = `---
title: "MCP 会话学习报告"
date: "${today}"
tags:
  - mcp-learning
  - session-report
  - coach
---

# MCP 会话学习报告

> 生成时间: ${new Date().toLocaleString()}

## 会话概览

| 指标 | 值 |
|------|-----|
| 服务器 | ${report.summary.serverId} |
| 时长 | ${report.summary.duration} |
| 总操作数 | ${report.summary.totalOps} |
| 新术语 | ${report.summary.newTerms} |

### 风险分布

${
  Object.keys(report.summary.riskBreakdown).length > 0
    ? Object.entries(report.summary.riskBreakdown)
        .map(([level, count]) => `- **${getRiskLabel(level as RiskLevel)}**: ${count} 次`)
        .join('\n')
    : '- 无风险操作'
}

## 操作时间线

| 时间 | 操作 | 风险 | 教练备注 |
|------|------|------|----------|
${report.timeline.map((t) => `| ${t.time} | \`${t.action}\` | ${t.risk} | ${t.coachNote ?? '-'} |`).join('\n')}
${report.timeline.length >= 50 ? '\n> ... 仅显示前 50 条操作\n' : ''}

## 学习分析

### 学习的概念
${report.learning.conceptsLearned.length > 0 ? report.learning.conceptsLearned.map((c) => `- ${c}`).join('\n') : '- 暂无新概念'}

### 薄弱环节
${report.learning.weakPoints.length > 0 ? report.learning.weakPoints.map((w) => `- ⚠️ ${w}`).join('\n') : '- 表现良好，无明显薄弱环节'}

### 掌握度变化
${report.learning.masteryChanges.length > 0 ? report.learning.masteryChanges.map((m) => `- **${m.concept}**: ${m.before}% → ${m.after}%`).join('\n') : '- 暂无掌握度数据'}

## 下一步建议

${report.nextSteps.map((s, i) => `${i + 1}. **${s.task}** (难度: ${s.difficulty})\n   - 原因: ${s.reason}`).join('\n\n')}

---

*由 MCP Learning Harness v1.0.0 生成*
`;
  return md;
}

// ── 公开 API ──

export interface GenerateReportInput {
  events: ExecutionEvent[];
  actions?: CanonicalAction[];
  terms?: TermCandidate[];
  coachMessages?: CoachMessage[];
  startTime?: string | Date;
}

export function generateSessionReport(input: GenerateReportInput): SessionReport {
  const { events, terms = [], coachMessages = [], startTime } = input;

  const durationMs = events.length > 0 && startTime
    ? new Date(events[events.length - 1].timestamp).getTime() - new Date(startTime).getTime()
    : events.length > 1
      ? new Date(events[events.length - 1].timestamp).getTime() - new Date(events[0].timestamp).getTime()
      : 0;

  const summary = buildSummary(events, terms, durationMs);
  const timeline = buildTimeline(events, coachMessages);
  const learning = buildLearning(terms, coachMessages, events);
  const nextSteps = generateNextSteps(events, terms, learning.weakPoints);

  const reportWithoutMarkdown: Omit<SessionReport, 'markdown'> = {
    summary,
    timeline,
    learning,
    nextSteps,
  };

  const markdown = buildMarkdown(reportWithoutMarkdown);

  return {
    ...reportWithoutMarkdown,
    markdown,
  };
}

export function downloadSessionReport(report: SessionReport, filename?: string): void {
  const today = new Date().toISOString().split('T')[0];
  const name = filename ?? `mcp-session-report-${today}.md`;
  const blob = new Blob([report.markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
