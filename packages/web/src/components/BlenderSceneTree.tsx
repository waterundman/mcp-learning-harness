'use client';

import { useState } from 'react';
import { Cube, Camera, Sun, Circle, GitBranch as GitBranchIcon } from '@phosphor-icons/react';
import { EmptyState } from './EmptyState';

interface SceneObject {
  name: string;
  type: string;
  location?: [number, number, number];
  children?: SceneObject[];
}

interface BlenderSceneTreeProps {
  objects: SceneObject[];
  selectedObject?: string;
  onSelect?: (objectName: string) => void;
}

const TYPE_ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  MESH: Cube,
  CAMERA: Camera,
  LIGHT: Sun,
  EMPTY: Circle,
  ARMATURE: GitBranchIcon,
};

const TYPE_COLORS: Record<string, string> = {
  MESH: 'var(--status-warning)',
  CAMERA: 'var(--status-info)',
  LIGHT: 'var(--status-warning)',
  EMPTY: 'var(--text-tertiary)',
  ARMATURE: 'var(--status-success)',
};

export function BlenderSceneTree({ objects, selectedObject, onSelect }: BlenderSceneTreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  if (objects.length === 0) {
    return (
      <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
        <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border-default)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>场景树</h2>
        </div>
        <div className="flex-1">
          <EmptyState
            icon={Cube}
            title="场景对象树"
            description="连接 Blender 后显示场景结构"
          />
        </div>
      </div>
    );
  }

  const toggleExpand = (name: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const renderObject = (obj: SceneObject, depth: number = 0) => {
    const hasChildren = obj.children && obj.children.length > 0;
    const isExpanded = expanded.has(obj.name);
    const isSelected = selectedObject === obj.name;

    return (
      <div key={obj.name}>
        <button
          onClick={() => {
            if (hasChildren) toggleExpand(obj.name);
            onSelect?.(obj.name);
          }}
          className={`w-full text-left px-2 py-1 flex items-center gap-1 hover:bg-[var(--bg-overlay)] transition-colors ${
            isSelected ? 'border-l-2' : ''
          }`}
          style={{
            paddingLeft: `${depth * 16 + 8}px`,
            background: isSelected ? 'var(--bg-overlay)' : undefined,
            borderLeftColor: isSelected ? 'var(--accent)' : undefined,
          }}
        >
          {hasChildren ? (
            <span className="text-xs w-3" style={{ color: 'var(--text-tertiary)' }}>{isExpanded ? '▼' : '▶'}</span>
          ) : (
            <span className="w-3" />
          )}
          <span className="text-sm">{(() => { const Icon = TYPE_ICONS[obj.type] ?? Cube; return <Icon size={14} />; })()}</span>
          <span className="text-xs truncate" style={{ color: TYPE_COLORS[obj.type] ?? 'var(--text-secondary)' }}>
            {obj.name}
          </span>
          <span className="text-[10px] ml-auto" style={{ color: 'var(--text-tertiary)' }}>{obj.type}</span>
        </button>
        {hasChildren && isExpanded && obj.children!.map((child) => renderObject(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      <div className="px-3 py-2 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-default)' }}>
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>场景树</h2>
        <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{objects.length} objects</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {objects.map((obj) => renderObject(obj))}
      </div>
    </div>
  );
}
