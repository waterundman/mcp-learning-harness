'use client';

import { useMemo } from 'react';
import { Network, ArrowRight, HardDrives } from '@phosphor-icons/react';
import type { CrossServerConcept } from '../lib/server-types';

interface CrossServerConceptsProps {
  concepts: CrossServerConcept[];
  onConceptClick?: (conceptKey: string) => void;
}

export function CrossServerConcepts({ concepts, onConceptClick }: CrossServerConceptsProps) {
  // 按 Server 数量排序
  const sortedConcepts = useMemo(() => {
    return [...concepts].sort((a, b) => b.servers.length - a.servers.length);
  }, [concepts]);

  if (sortedConcepts.length === 0) {
    return (
      <div className="p-4 text-center">
        <Network size={32} className="mx-auto mb-2 opacity-25" style={{ color: 'var(--text-tertiary)' }} />
        <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
          暂无跨 Server 概念
        </p>
        <p className="text-[10px] mt-1" style={{ color: 'var(--text-tertiary)' }}>
          当多个 Server 使用相同概念时，会自动识别关联
        </p>
      </div>
    );
  }

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center gap-2 mb-3">
        <Network size={14} style={{ color: 'var(--accent)' }} />
        <h3 className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
          跨 Server 概念关联
        </h3>
        <span
          className="text-[10px] px-1.5 py-0.5 rounded"
          style={{
            background: 'var(--bg-overlay)',
            color: 'var(--text-tertiary)',
          }}
        >
          {sortedConcepts.length}
        </span>
      </div>

      <div className="space-y-1.5">
        {sortedConcepts.map((concept) => (
          <div
            key={concept.conceptKey}
            className="p-2 rounded border cursor-pointer transition-colors hover:bg-[var(--bg-overlay)]"
            style={{
              borderColor: 'var(--border-default)',
              background: 'var(--bg-surface)',
            }}
            onClick={() => onConceptClick?.(concept.conceptKey)}
          >
            {/* 概念标题 */}
            <div className="flex items-center justify-between mb-1.5">
              <span
                className="text-xs font-medium"
                style={{ color: 'var(--text-primary)' }}
              >
                {concept.conceptKey}
              </span>
              <span
                className="text-[10px] px-1.5 py-0.5 rounded"
                style={{
                  background: 'var(--status-success)',
                  color: 'white',
                }}
              >
                {concept.servers.length} Server
              </span>
            </div>

            {/* Server 列表 */}
            <div className="flex items-center gap-1 flex-wrap">
              {concept.servers.map((server, index) => (
                <div key={server.serverId} className="flex items-center gap-1">
                  <div
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px]"
                    style={{
                      background: 'var(--bg-overlay)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <HardDrives size={10} />
                    <span>{server.serverId}</span>
                    <span style={{ color: 'var(--text-tertiary)' }}>
                      ({server.frequency})
                    </span>
                  </div>
                  {index < concept.servers.length - 1 && (
                    <ArrowRight size={10} style={{ color: 'var(--text-tertiary)' }} />
                  )}
                </div>
              ))}
            </div>

            {/* 关联概念 */}
            {concept.relatedConcepts.length > 0 && (
              <div className="mt-1.5 pt-1.5 border-t" style={{ borderColor: 'var(--border-default)' }}>
                <div className="text-[10px] mb-1" style={{ color: 'var(--text-tertiary)' }}>
                  关联概念:
                </div>
                <div className="flex flex-wrap gap-1">
                  {concept.relatedConcepts.slice(0, 3).map((related) => (
                    <span
                      key={related.conceptKey}
                      className="text-[10px] px-1 py-0.5 rounded"
                      style={{
                        background: 'var(--bg-overlay)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {related.conceptKey}
                    </span>
                  ))}
                  {concept.relatedConcepts.length > 3 && (
                    <span
                      className="text-[10px] px-1 py-0.5 rounded"
                      style={{
                        background: 'var(--bg-overlay)',
                        color: 'var(--text-tertiary)',
                      }}
                    >
                      +{concept.relatedConcepts.length - 3}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
