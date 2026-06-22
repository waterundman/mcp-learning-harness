import type { ExecutionEvent, CanonicalAction, TermCandidate } from './types';

function groupByDate(events: ExecutionEvent[]): Record<string, ExecutionEvent[]> {
  const groups: Record<string, ExecutionEvent[]> = {};
  for (const evt of events) {
    const date = new Date(evt.timestamp).toISOString().split('T')[0];
    (groups[date] ??= []).push(evt);
  }
  return groups;
}

export function exportEventLog(events: ExecutionEvent[]): string {
  const grouped = groupByDate(events);
  const today = new Date().toISOString().split('T')[0];
  let md = `---\ntitle: "MCP 操作日志"\ndate: "${today}"\ntags:\n  - mcp-learning\n  - event-log\n---\n\n`;

  for (const [date, dayEvents] of Object.entries(grouped)) {
    md += `## ${date}\n\n`;
    md += '| 时间 | 方向 | 方法 | 服务器 | 风险 |\n';
    md += '|------|------|------|--------|------|\n';
    for (const evt of dayEvents) {
      const time = new Date(evt.timestamp).toLocaleTimeString();
      const dir = evt.direction === 'request_out' ? '→' : '←';
      md += `| ${time} | ${dir} | ${evt.rpcMethod} | ${evt.serverId} | ${evt.riskLevel ?? '-'} |\n`;
    }
    md += '\n';
  }
  return md;
}

export function exportTermCard(term: TermCandidate): string {
  return `---
title: "${term.surface}"
domain: "${term.domain}"
confidence: ${term.confidence}
tags:
  - mcp-learning
  - term
  - domain/${term.domain}
---

# ${term.surface}

> 领域: ${term.domain} | 置信度: ${(term.confidence * 100).toFixed(0)}%

## 概念
${term.layeredExplanation.l1_concept}

## 在当前操作中
${term.layeredExplanation.l2_usage}

## 参数与错误
${term.layeredExplanation.l3_parameters}

## 底层原理
${term.layeredExplanation.l4_principle}

## 证据来源
${term.evidence.map((e: string) => `- \`${e}\``).join('\n')}
`;
}

export function exportLearningSummary(data: {
  events: ExecutionEvent[];
  actions: CanonicalAction[];
  terms: TermCandidate[];
}): string {
  const today = new Date().toISOString().split('T')[0];

  const serverCounts: Record<string, number> = {};
  for (const e of data.events) {
    serverCounts[e.serverId] = (serverCounts[e.serverId] ?? 0) + 1;
  }

  const riskCounts: Record<string, number> = {};
  for (const a of data.actions) {
    if (a.riskLevel !== 'read') {
      riskCounts[a.riskLevel] = (riskCounts[a.riskLevel] ?? 0) + 1;
    }
  }

  let md = `---
title: "MCP 学习摘要"
date: "${today}"
tags:
  - mcp-learning
  - summary
---

# MCP 学习摘要

## 统计
- 总事件数: ${data.events.length}
- 总动作数: ${data.actions.length}
- 术语发现: ${data.terms.length}
- 涉及服务器: ${Object.keys(serverCounts).join(', ') || '无'}

## 高风险操作
${
  Object.entries(riskCounts).length > 0
    ? Object.entries(riskCounts).map(([level, count]) => `- **${level}**: ${count} 次`).join('\n')
    : '无高风险操作'
}

## 术语列表
${
  data.terms.length > 0
    ? data.terms.map((t) => `- **${t.surface}** (${t.domain}): ${t.layeredExplanation.l1_concept}`).join('\n')
    : '暂无术语'
}

## 操作时间线
${data.events
  .slice(0, 20)
  .map((e) => {
    const time = new Date(e.timestamp).toLocaleTimeString();
    const dir = e.direction === 'request_out' ? '→' : '←';
    return `- ${time} ${dir} \`${e.rpcMethod}\` [${e.serverId}]`;
  })
  .join('\n')}
${data.events.length > 20 ? `\n> ... 还有 ${data.events.length - 20} 个事件` : ''}
`;
  return md;
}

export function downloadMarkdown(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
