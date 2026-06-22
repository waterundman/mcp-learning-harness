'use client';

import { Palette } from '@phosphor-icons/react';
import { RISK_CLASSES, type RiskLevel } from '../lib/risk-styles';
import { EmptyState } from './EmptyState';

interface BlenderOperation {
  id: string;
  timestamp: string;
  intent: string;
  bpyOperation: string | null;
  riskLevel: string;
  code?: string;
}

interface BlenderOperationPanelProps {
  operations: BlenderOperation[];
  onApprove?: (code: string) => void;
  onDeny?: (code: string) => void;
  onOperationSelect?: (op: BlenderOperation) => void;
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

export function BlenderOperationPanel({ operations, onOperationSelect }: BlenderOperationPanelProps) {
  if (operations.length === 0) {
    return (
      <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
        <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border-default)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>Blender 操作</h2>
        </div>
        <div className="flex-1">
          <EmptyState
            icon={Palette}
            title="连接 Blender MCP"
            description="操作历史将在此显示"
            illustration={
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none" className="opacity-30">
                <rect x="8" y="14" width="32" height="24" rx="2" stroke="var(--text-tertiary)" strokeWidth="1" strokeDasharray="3,3" />
                <path d="M8 14L24 6L40 14" stroke="var(--text-tertiary)" strokeWidth="1" strokeDasharray="3,3" />
                <path d="M24 6V38" stroke="var(--text-tertiary)" strokeWidth="1" strokeDasharray="3,3" opacity="0.5" />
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
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>Blender 操作</h2>
        <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{operations.length} ops</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {operations.map((op, i) => {
          const risk = RISK_CLASSES[op.riskLevel as RiskLevel];
          return (
            <div key={op.id} className="flex gap-3 px-3 py-2 hover:bg-[var(--bg-overlay)] transition-colors cursor-pointer"
              onClick={() => onOperationSelect?.(op)}>
              <div className="flex flex-col items-center w-4 flex-shrink-0">
                <div className="w-2 h-2 rounded-full mt-1.5" style={{ background: risk?.dot ?? 'var(--text-tertiary)' }} />
                {i < operations.length - 1 && (
                  <div className="w-px flex-1 mt-1" style={{ background: 'var(--border-subtle)' }} />
                )}
              </div>
              <div className="flex-1 pb-3 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm truncate" style={{ color: 'var(--text-primary)' }}>{op.intent}</span>
                  <span className={`text-[10px] px-1 rounded flex-shrink-0 ${risk?.badge ?? ''}`}>{op.riskLevel}</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  {op.bpyOperation && (
                    <code className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-overlay)', color: 'var(--accent-muted)', fontFamily: 'var(--font-mono)' }}>
                      {op.bpyOperation}
                    </code>
                  )}
                  <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                    {formatRelativeTime(op.timestamp)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
