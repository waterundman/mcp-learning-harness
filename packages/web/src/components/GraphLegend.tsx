'use client';

import type { NodeType } from '../lib/types';
export type { NodeType } from '../lib/types';

const LEGEND_ITEMS: Array<{ type: NodeType; label: string; color: string }> = [
  { type: 'action', label: '操作', color: 'var(--status-warning)' },
  { type: 'object', label: '对象', color: 'var(--status-credential)' },
  { type: 'term', label: '术语', color: 'var(--status-success)' },
  { type: 'concept', label: '概念', color: 'var(--status-info)' },
  { type: 'risk', label: '风险', color: 'var(--status-danger)' },
  { type: 'exercise', label: '练习', color: 'var(--status-warning)' },
];

interface GraphLegendProps {
  visibleTypes: Set<NodeType>;
  onToggle: (type: NodeType) => void;
}

export function GraphLegend({ visibleTypes, onToggle }: GraphLegendProps) {
  return (
    <div className="flex flex-wrap gap-2 p-2">
      {LEGEND_ITEMS.map((item) => (
        <button
          key={item.type}
          onClick={() => onToggle(item.type)}
          className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-opacity ${
            visibleTypes.has(item.type) ? 'opacity-100' : 'opacity-30'
          }`}
        >
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
          <span style={{ color: 'var(--text-secondary)' }}>{item.label}</span>
        </button>
      ))}
    </div>
  );
}
