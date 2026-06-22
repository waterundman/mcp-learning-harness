'use client';

import { useMemo } from 'react';
import { Package, Bug, GitMerge, GearSix, GitBranch, Note, Tag, MagnifyingGlass } from '@phosphor-icons/react';
import { RISK_CLASSES, type RiskLevel } from '../lib/risk-styles';
import { EmptyState } from './EmptyState';

interface GitHubOperation {
  id: string;
  timestamp: string;
  intent: string;
  toolName: string;
  riskLevel: string;
  args?: Record<string, unknown>;
}

interface GitHubOperationPanelProps {
  operations: GitHubOperation[];
  onApprove?: (operation: string, args: Record<string, unknown>) => void;
  onDeny?: (operation: string, args: Record<string, unknown>) => void;
  onOperationSelect?: (op: GitHubOperation) => void;
}

const TOOL_ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  repository: Package,
  issue: Bug,
  pull_request: GitMerge,
  workflow: GearSix,
  branch: GitBranch,
  commit: Note,
  release: Tag,
  search: MagnifyingGlass,
};

function getToolIcon(toolName: string): React.ComponentType<{ size?: number }> {
  for (const [key, icon] of Object.entries(TOOL_ICONS)) {
    if (toolName.toLowerCase().includes(key)) return icon;
  }
  return GitBranch;
}

function getToolType(toolName: string): string {
  if (toolName.includes('issue')) return 'Issues';
  if (toolName.includes('pull_request') || toolName.includes('pr')) return 'Pull Requests';
  if (toolName.includes('branch')) return 'Branches';
  if (toolName.includes('commit')) return 'Commits';
  if (toolName.includes('release') || toolName.includes('tag')) return 'Releases';
  if (toolName.includes('workflow')) return 'Workflows';
  if (toolName.includes('search')) return 'Search';
  return 'Other';
}

function formatRelativeTime(timestamp: string): string {
  const diff = Date.now() - new Date(timestamp).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

export function GitHubOperationPanel({ operations, onOperationSelect }: GitHubOperationPanelProps) {
  const groupedOps = useMemo(() => {
    const groups: Record<string, GitHubOperation[]> = {};
    for (const op of operations) {
      const group = getToolType(op.toolName);
      (groups[group] ??= []).push(op);
    }
    return groups;
  }, [operations]);

  if (operations.length === 0) {
    return (
      <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
        <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border-default)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>GitHub 操作</h2>
        </div>
        <div className="flex-1">
          <EmptyState
            icon={GitBranch}
            title="连接 GitHub MCP"
            description="操作历史将在此显示"
            illustration={
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none" className="opacity-30">
                <circle cx="16" cy="12" r="3" stroke="var(--text-tertiary)" strokeWidth="1" />
                <circle cx="32" cy="20" r="3" stroke="var(--text-tertiary)" strokeWidth="1" />
                <circle cx="16" cy="36" r="3" stroke="var(--text-tertiary)" strokeWidth="1" />
                <path d="M16 15V33" stroke="var(--text-tertiary)" strokeWidth="1" />
                <path d="M16 20C16 20 24 20 32 20" stroke="var(--text-tertiary)" strokeWidth="1" strokeDasharray="2,2" />
              </svg>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      <div className="px-3 py-2 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-default)' }}>
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>GitHub 操作</h2>
        <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{operations.length} ops</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {Object.entries(groupedOps).map(([group, ops]) => (
          <div key={group}>
            <div className="text-section-title px-3 pt-3 pb-1" style={{ color: 'var(--text-tertiary)' }}>
              {group}
            </div>
            {ops.map((op, i) => {
              const risk = RISK_CLASSES[op.riskLevel as RiskLevel];
              const ToolIcon = getToolIcon(op.toolName);
              return (
                <div key={op.id} className="flex gap-3 px-3 py-2 hover:bg-[var(--bg-overlay)] transition-colors cursor-pointer"
                  onClick={() => onOperationSelect?.(op)}>
                  <div className="flex flex-col items-center w-4 flex-shrink-0">
                    <div className="w-2 h-2 rounded-full mt-1.5" style={{ background: risk?.dot ?? 'var(--text-tertiary)' }} />
                    {i < ops.length - 1 && (
                      <div className="w-px flex-1 mt-1" style={{ background: 'var(--border-subtle)' }} />
                    )}
                  </div>
                  <div className="flex-1 pb-3 min-w-0">
                    <div className="flex items-center gap-2">
                      <ToolIcon size={12} />
                      <span className="text-sm truncate" style={{ color: 'var(--text-primary)' }}>{op.intent}</span>
                      <span className={`text-[10px] px-1 rounded flex-shrink-0 ${risk?.badge ?? ''}`}>{op.riskLevel}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <code className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-overlay)', color: 'var(--accent-muted)', fontFamily: 'var(--font-mono)' }}>
                        {op.toolName}
                      </code>
                      <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                        {formatRelativeTime(op.timestamp)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
