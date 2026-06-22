'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { AsteriskSimple, X } from '@phosphor-icons/react';
import cytoscape from 'cytoscape';
import {
  getAllNodes,
  getGraph,
  getMastery,
  getRelatedKeys,
  type ConceptNode,
  type ConceptEdge,
  type MasteryState,
} from '../lib/concept-store';
import { EmptyState } from './EmptyState';

// ── 掌握度颜色: 红(0) → 黄(0.5) → 绿(1) ──

function getMasteryColor(mastery: number): string {
  const m = Math.max(0, Math.min(1, mastery));
  if (m < 0.5) {
    const t = m / 0.5;
    const r = Math.round(220 + (220 - 220) * t);
    const g = Math.round(60 + (180 - 60) * t);
    const b = Math.round(60 + (40 - 60) * t);
    return `rgb(${r},${g},${b})`;
  }
  const t = (m - 0.5) / 0.5;
  const r = Math.round(220 + (60 - 220) * t);
  const g = Math.round(180 + (180 - 180) * t);
  const b = Math.round(40 + (60 - 40) * t);
  return `rgb(${r},${g},${b})`;
}

function getMasteryLabel(mastery: number): string {
  if (mastery < 0.2) return '未掌握';
  if (mastery < 0.4) return '初步了解';
  if (mastery < 0.6) return '基本掌握';
  if (mastery < 0.8) return '熟练';
  return '精通';
}

// ── 节点类型标签色 ──

const NODE_TYPE_COLORS: Record<string, string> = {
  action: '#e5a535',
  term: '#3b82f6',
  concept: '#8b5cf6',
};

// ── 主组件 ──

export function ConceptGraphView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);

  const [graphData, setGraphData] = useState<{
    nodes: ConceptNode[];
    edges: ConceptEdge[];
  } | null>(null);

  const [selectedNode, setSelectedNode] = useState<ConceptNode | null>(null);
  const [selectedMastery, setSelectedMastery] = useState<MasteryState | null>(null);
  const [relatedNodes, setRelatedNodes] = useState<ConceptNode[]>([]);

  // ── 从 concept-store 加载数据 ──

  const refreshData = useCallback(() => {
    const nodes = getAllNodes();
    if (nodes.length === 0) {
      setGraphData(null);
      return;
    }
    const store = getGraph();
    setGraphData({ nodes, edges: store.edges });
  }, []);

  useEffect(() => {
    refreshData();
    const interval = setInterval(refreshData, 2000);
    return () => clearInterval(interval);
  }, [refreshData]);

  // ── 节点点击处理 ──

  const handleNodeClick = useCallback(
    (nodeKey: string) => {
      const store = getGraph();
      const node = store.nodes.get(nodeKey);
      if (!node) return;

      setSelectedNode(node);
      setSelectedMastery(getMastery(nodeKey));

      const relatedKeys = getRelatedKeys(nodeKey);
      const related = relatedKeys
        .map((k) => store.nodes.get(k))
        .filter((n): n is ConceptNode => n !== undefined);
      setRelatedNodes(related);
    },
    [],
  );

  // ── Cytoscape 初始化 ──

  useEffect(() => {
    if (!containerRef.current || !graphData) return;

    const maxFreq = Math.max(...graphData.nodes.map((n) => n.frequency), 1);

    const elements: cytoscape.ElementDefinition[] = [];

    for (const node of graphData.nodes) {
      const mastery = getMastery(node.key);
      const sizeScale = 24 + (node.frequency / maxFreq) * 40;
      elements.push({
        group: 'nodes',
        data: {
          id: node.key,
          label: node.label,
          nodeType: node.type,
          frequency: node.frequency,
          mastery: mastery.mastery,
          size: sizeScale,
        },
      });
    }

    for (const edge of graphData.edges) {
      elements.push({
        group: 'edges',
        data: {
          id: `${edge.from}->${edge.to}:${edge.type}`,
          source: edge.from,
          target: edge.to,
          edgeType: edge.type,
          weight: edge.weight,
        },
      });
    }

    if (cyRef.current) {
      cyRef.current.destroy();
    }

    const textColor = getComputedStyle(document.documentElement)
      .getPropertyValue('--text-primary')
      .trim() || '#e0e0e0';
    const borderColor = getComputedStyle(document.documentElement)
      .getPropertyValue('--border-default')
      .trim() || '#2a2a3e';
    const tertiaryColor = getComputedStyle(document.documentElement)
      .getPropertyValue('--text-tertiary')
      .trim() || '#555';
    const accentColor = getComputedStyle(document.documentElement)
      .getPropertyValue('--accent')
      .trim() || '#4a9eff';

    cyRef.current = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'background-color': (ele: cytoscape.NodeSingular) =>
              getMasteryColor(ele.data('mastery') as number),
            color: textColor,
            'text-valign': 'center',
            'text-halign': 'center',
            'font-size': '10px',
            'font-family': 'var(--font-sans)',
            width: (ele: cytoscape.NodeSingular) => ele.data('size') as number,
            height: (ele: cytoscape.NodeSingular) => ele.data('size') as number,
            'text-wrap': 'ellipsis',
            'text-max-width': '70px',
            'border-width': 2,
            'border-color': (ele: cytoscape.NodeSingular) =>
              getMasteryColor(ele.data('mastery') as number),
            'background-opacity': 0.25,
          } as cytoscape.Css.Node,
        },
        {
          selector: 'edge',
          style: {
            width: (ele: cytoscape.EdgeSingular) =>
              Math.max(1, Math.min(6, (ele.data('weight') as number) * 1.5)),
            'line-color': borderColor,
            'target-arrow-color': borderColor,
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(edgeType)',
            'font-size': '8px',
            'font-family': 'var(--font-sans)',
            color: tertiaryColor,
          } as cytoscape.Css.Edge,
        },
        {
          selector: ':selected',
          style: {
            'border-width': 3,
            'border-color': accentColor,
            'background-opacity': 0.4,
          } as cytoscape.Css.Node,
        },
      ],
      layout: {
        name: 'breadthfirst',
        directed: true,
        spacingFactor: 1.5,
      },
    });

    cyRef.current.on('tap', 'node', (evt) => {
      const key = evt.target.data('id');
      handleNodeClick(key);
    });

    return () => {
      cyRef.current?.destroy();
    };
  }, [graphData, handleNodeClick]);

  // ── 空状态 ──

  if (!graphData) {
    return (
      <div className="h-full cytoscape-container" style={{ background: 'var(--bg-base)' }}>
        <EmptyState
          icon={AsteriskSimple}
          title="概念依赖图"
          description="使用工具和术语后，概念图谱将自动构建"
          illustration={
            <div className="relative w-20 h-16">
              {[
                { cx: 20, cy: 12 },
                { cx: 50, cy: 8 },
                { cx: 35, cy: 32 },
                { cx: 65, cy: 28 },
              ].map((pos, i) => (
                <div key={i} className="absolute w-2 h-2 rounded-full" style={{
                  left: pos.cx, top: pos.cy,
                  background: 'var(--accent)',
                  opacity: 0.25,
                }} />
              ))}
              <svg className="absolute inset-0 w-full h-full" style={{ opacity: 0.15 }}>
                <line x1="20" y1="12" x2="50" y2="8" stroke="var(--accent)" strokeWidth="1" />
                <line x1="20" y1="12" x2="35" y2="32" stroke="var(--accent)" strokeWidth="1" />
                <line x1="50" y1="8" x2="65" y2="28" stroke="var(--accent)" strokeWidth="1" />
                <line x1="35" y1="32" x2="65" y2="28" stroke="var(--accent)" strokeWidth="1" />
              </svg>
            </div>
          }
        />
      </div>
    );
  }

  // ── 主渲染 ──

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full cytoscape-container" />

      {/* ── 节点详情抽屉 ── */}
      {selectedNode && (
        <div
          className="absolute top-0 right-0 h-full w-72 border-l flex flex-col overflow-hidden z-10"
          style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}
        >
          {/* 抽屉头部 */}
          <div
            className="flex items-center justify-between px-3 py-2 border-b flex-shrink-0"
            style={{ borderColor: 'var(--border-default)' }}
          >
            <span
              className="text-xs font-semibold"
              style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}
            >
              概念详情
            </span>
            <button
              onClick={() => setSelectedNode(null)}
              className="flex items-center justify-center w-6 h-6 rounded transition-colors"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X size={12} />
            </button>
          </div>

          {/* 抽屉内容 */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* 节点名称 */}
            <div>
              <div
                className="text-sm font-medium"
                style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}
              >
                {selectedNode.label}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded"
                  style={{
                    background: NODE_TYPE_COLORS[selectedNode.type] ?? 'var(--accent)',
                    color: '#fff',
                    opacity: 0.8,
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  {selectedNode.type}
                </span>
                <span
                  className="text-[10px]"
                  style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}
                >
                  使用 {selectedNode.frequency} 次
                </span>
              </div>
            </div>

            <div className="h-px" style={{ background: 'var(--border-default)' }} />

            {/* 掌握度 */}
            {selectedMastery && (
              <div>
                <div
                  className="text-[11px] font-medium mb-2"
                  style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)' }}
                >
                  掌握度
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className="flex-1 h-2 rounded-full overflow-hidden"
                    style={{ background: 'var(--bg-overlay)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${selectedMastery.mastery * 100}%`,
                        background: getMasteryColor(selectedMastery.mastery),
                      }}
                    />
                  </div>
                  <span
                    className="text-xs font-medium"
                    style={{
                      color: getMasteryColor(selectedMastery.mastery),
                      fontFamily: 'var(--font-sans)',
                    }}
                  >
                    {(selectedMastery.mastery * 100).toFixed(0)}%
                  </span>
                </div>
                <div
                  className="text-[10px] mt-1"
                  style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}
                >
                  {getMasteryLabel(selectedMastery.mastery)} · 接触 {selectedMastery.exposureCount} 次 · 成功 {selectedMastery.successCount} / 失败 {selectedMastery.failureCount}
                </div>
                {selectedMastery.lastPracticedAt && (
                  <div
                    className="text-[10px] mt-0.5"
                    style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}
                  >
                    最近练习: {new Date(selectedMastery.lastPracticedAt).toLocaleDateString()}
                  </div>
                )}
              </div>
            )}

            <div className="h-px" style={{ background: 'var(--border-default)' }} />

            {/* 相关术语 */}
            <div>
              <div
                className="text-[11px] font-medium mb-2"
                style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)' }}
              >
                关联概念 ({relatedNodes.length})
              </div>
              {relatedNodes.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {relatedNodes.map((rn) => {
                    const rm = getMastery(rn.key);
                    return (
                      <button
                        key={rn.key}
                        onClick={() => handleNodeClick(rn.key)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded transition-colors"
                        style={{
                          background: 'var(--bg-overlay)',
                          border: '1px solid var(--border-default)',
                          fontFamily: 'var(--font-sans)',
                        }}
                      >
                        <div
                          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                          style={{ background: getMasteryColor(rm.mastery) }}
                        />
                        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          {rn.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div
                  className="text-[10px]"
                  style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}
                >
                  暂无关联概念
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
