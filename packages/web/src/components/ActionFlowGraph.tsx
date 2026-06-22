'use client';

import { useMemo, useCallback } from 'react';
import { Lightning } from '@phosphor-icons/react';
import { EmptyState } from './EmptyState';
import {
  ReactFlow,
  Background,
  Controls,
  type Node,
  type Edge,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from '@dagrejs/dagre';
import type { ExecutionEvent, CanonicalAction } from '../lib/types';

interface ActionFlowGraphProps {
  events: ExecutionEvent[];
  actions: CanonicalAction[];
  onNodeClick?: (nodeId: string) => void;
}

const RISK_NODE_COLOR_VARS: Record<string, string> = {
  read: '--risk-read',
  write: '--risk-write',
  destructive: '--risk-destructive',
  credentialed: '--risk-credentialed',
};

const RISK_SIZES: Record<string, { width: number; borderWidth: number }> = {
  read:         { width: 200, borderWidth: 1 },
  write:        { width: 240, borderWidth: 1.5 },
  destructive:  { width: 280, borderWidth: 2 },
  credentialed: { width: 240, borderWidth: 1.5 },
};

function getCSSVar(varName: string, fallback = ''): string {
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || fallback;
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

function layoutNodes(nodes: Node[], edges: Edge[]): Node[] {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'TB', nodesep: 60, ranksep: 80 });

  for (const node of nodes) {
    const width = (node.style?.width as number) ?? 240;
    g.setNode(node.id, { width, height: 80 });
  }
  for (const edge of edges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  return nodes.map(node => {
    const pos = g.node(node.id);
    const width = (node.style?.width as number) ?? 240;
    return {
      ...node,
      position: { x: pos.x - width / 2, y: pos.y - 40 },
    };
  });
}

export function ActionFlowGraph({ events, actions, onNodeClick }: ActionFlowGraphProps) {
  const { nodes, edges } = useMemo(() => {
    const rawNodes: Node[] = [];
    const rawEdges: Edge[] = [];

    const resolvedRiskColors: Record<string, string> = {};
    for (const [key, varName] of Object.entries(RISK_NODE_COLOR_VARS)) {
      resolvedRiskColors[key] = getCSSVar(varName) || getCSSVar('--accent', '#4a9eff');
    }
    const accentColor = getCSSVar('--accent', '#4a9eff');
    const borderDefault = getCSSVar('--border-default') || '#2a2a3e';
    const bgRaised = getCSSVar('--bg-raised') || '#1a1a2e';
    const textBright = getCSSVar('--text-primary') || '#e0e0e0';
    const tertiaryColor = getCSSVar('--text-tertiary') || '#666';

    events.forEach((event, index) => {
      const isRequest = event.direction === 'request_out';
      const isResponse = event.direction === 'response_in';
      const hasAction = actions.find((a) => a.eventId === event.eventId);
      const riskColor = hasAction ? (resolvedRiskColors[hasAction.riskLevel] ?? accentColor) : accentColor;
      const size = RISK_SIZES[hasAction?.riskLevel ?? 'read'] ?? RISK_SIZES.read;

      rawNodes.push({
        id: event.eventId,
        type: isRequest ? 'input' : isResponse ? 'output' : 'default',
        position: { x: 0, y: 0 },
        data: {
          label: (
            <div className="text-xs" style={{ fontFamily: 'var(--font-sans)' }}>
              <div className="font-medium mb-0.5" style={{ color: textBright }}>{event.rpcMethod}</div>
              {hasAction && (
                <div className="text-[11px] leading-snug" style={{ color: riskColor }}>{hasAction.intent}</div>
              )}
              <div className="text-[10px] mt-1" style={{ color: tertiaryColor }}>{formatRelativeTime(event.timestamp)}</div>
            </div>
          ),
        },
        style: {
          width: size.width,
          borderWidth: size.borderWidth,
          borderColor: hasAction ? riskColor : borderDefault,
          borderRadius: 8,
          background: bgRaised,
          padding: 10,
          boxShadow: hasAction ? `0 0 15px ${riskColor}30` : 'none',
        },
      });

      if (index < events.length - 1) {
        rawEdges.push({
          id: `${event.eventId}-${events[index + 1].eventId}`,
          source: event.eventId,
          target: events[index + 1].eventId,
          animated: false,
          markerEnd: { type: MarkerType.ArrowClosed, color: borderDefault },
          style: { stroke: borderDefault, strokeWidth: 1 },
        });
      }

      if (isRequest && event.requestId) {
        const response = events.find(
          (e) => e.direction === 'response_in' && e.requestId === event.requestId
        );
        if (response) {
          rawEdges.push({
            id: `resp-${event.eventId}`,
            source: event.eventId,
            target: response.eventId,
            animated: true,
            style: {
              stroke: getCSSVar('--status-success', '#22c55e'),
              strokeWidth: 2,
              strokeDasharray: '6,4',
            },
          });
        }
      }
    });

    const laidOutNodes = layoutNodes(rawNodes, rawEdges);
    return { nodes: laidOutNodes, edges: rawEdges };
  }, [events, actions]);

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      onNodeClick?.(node.id);
    },
    [onNodeClick]
  );

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full relative" style={{ background: 'var(--bg-base)' }}>
        <EmptyState
          icon={Lightning}
          title="操作星图"
          description="MCP 事件将以节点图形式展示"
          illustration={
            <div className="relative w-24 h-16">
              {[
                { left: '10%', top: '20%', w: 28, h: 18 },
                { left: '50%', top: '10%', w: 32, h: 20 },
                { left: '30%', top: '55%', w: 24, h: 16 },
                { left: '70%', top: '50%', w: 30, h: 18 },
              ].map((box, i) => (
                <div key={i} className="absolute rounded border border-dashed" style={{
                  left: box.left, top: box.top, width: box.w, height: box.h,
                  borderColor: 'var(--border-default)',
                  opacity: 0.4,
                  animation: `pulse-dot 3s ease-in-out ${i * 0.5}s infinite`,
                }} />
              ))}
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="h-full" style={{ background: 'var(--bg-base)' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodeClick={handleNodeClick}
        fitView
        attributionPosition="bottom-left"
      >
        <Background color="var(--border-default)" gap={24} size={0.5} />
        <Controls />
      </ReactFlow>
    </div>
  );
}
