'use client';

import type { IconProps } from '@phosphor-icons/react';

interface EmptyStateProps {
  icon: React.ComponentType<IconProps>;
  title: string;
  description?: string;
  illustration?: React.ReactNode;
  action?: { label: string; onClick: () => void };
}

export function EmptyState({ icon: Icon, title, description, illustration, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 px-6">
      {illustration ?? (
        <div className="w-14 h-14 rounded-xl flex items-center justify-center" style={{ background: 'var(--bg-raised)', border: '1px solid var(--border-subtle)' }}>
          <Icon size={22} style={{ color: 'var(--text-tertiary)' }} />
        </div>
      )}
      <div className="text-center max-w-xs">
        <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>{title}</p>
        {description && <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-tertiary)' }}>{description}</p>}
      </div>
      {action && (
        <button onClick={action.onClick} className="text-xs px-3 py-1.5 rounded-lg transition-colors" style={{ border: '1px solid var(--border-default)', color: 'var(--text-secondary)' }}>
          {action.label}
        </button>
      )}
    </div>
  );
}
