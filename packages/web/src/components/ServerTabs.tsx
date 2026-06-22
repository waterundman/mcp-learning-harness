'use client';

import { useState, useCallback } from 'react';
import { Palette, GitBranch, HardDrives, Plus, X, WifiHigh, WifiSlash, Gear } from '@phosphor-icons/react';
import type { ServerInstance, ServerConfig } from '../lib/server-types';
import type { ServerStats } from '../lib/server-types';

// ── 图标映射 ──

const ICON_MAP: Record<string, React.ComponentType<Record<string, unknown>>> = {
  Palette,
  GitBranch,
  HardDrives,
};

interface ServerTabsProps {
  servers: ServerInstance[];
  activeServerId: string | null;
  serverStats: ServerStats[];
  onSelectServer: (serverId: string) => void;
  onAddServer: (config: ServerConfig) => void;
  onRemoveServer: (serverId: string) => void;
  onConnectServer: (serverId: string) => void;
  onDisconnectServer: (serverId: string) => void;
  onReconnectServer: (serverId: string) => void;
}

export function ServerTabs({
  servers,
  activeServerId,
  serverStats,
  onSelectServer,
  onAddServer,
  onRemoveServer,
  onConnectServer,
  onDisconnectServer,
  onReconnectServer,
}: ServerTabsProps) {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newServerConfig, setNewServerConfig] = useState<Partial<ServerConfig>>({
    id: '',
    name: '',
    url: 'http://localhost:4502',
    icon: 'Palette',
    color: 'var(--accent)',
    enabled: true,
    autoConnect: true,
  });

  const handleAddServer = useCallback(() => {
    if (newServerConfig.id && newServerConfig.name && newServerConfig.url) {
      onAddServer(newServerConfig as ServerConfig);
      setNewServerConfig({
        id: '',
        name: '',
        url: 'http://localhost:4502',
        icon: 'Palette',
        color: 'var(--accent)',
        enabled: true,
        autoConnect: true,
      });
      setShowAddDialog(false);
    }
  }, [newServerConfig, onAddServer]);

  const getServerIcon = (iconName: string) => {
    return ICON_MAP[iconName] || Palette;
  };

  const getServerStatsForId = (serverId: string) => {
    return serverStats.find((s) => s.serverId === serverId);
  };

  return (
    <div className="flex items-center gap-1 overflow-x-auto">
      {/* Server Tab 按钮 */}
      {servers.map((server) => {
        const isActive = activeServerId === server.config.id;
        const stats = getServerStatsForId(server.config.id);
        const Icon = getServerIcon(server.config.icon);

        return (
          <div key={server.config.id} className="relative group">
            <button
              onClick={() => onSelectServer(server.config.id)}
              className="relative flex items-center gap-1.5 px-3 py-2 transition-all duration-200"
              style={{
                background: isActive ? 'var(--bg-base)' : 'transparent',
                color: isActive ? server.config.color : 'var(--text-secondary)',
                borderBottom: isActive ? `2px solid ${server.config.color}` : '2px solid transparent',
                fontWeight: isActive ? 600 : 500,
                fontSize: '0.75rem',
              }}
            >
              <Icon size={14} weight="duotone" />
              <span>{server.config.name}</span>
              
              {/* 连接状态指示器 */}
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  background: server.state.connected ? 'var(--status-success)' : 'var(--status-danger)',
                }}
              />

              {/* 事件计数 */}
              {stats && stats.totalEvents > 0 && (
                <span
                  className="text-[10px] px-1 rounded"
                  style={{
                    background: 'var(--bg-overlay)',
                    color: 'var(--text-tertiary)',
                  }}
                >
                  {stats.totalEvents}
                </span>
              )}

              {/* 新事件指示器 */}
              {server.state.lastActivity && !isActive && (
                <div className="w-1.5 h-1.5 rounded-full animate-pulse-dot" style={{ background: server.config.color }} />
              )}
            </button>

            {/* 悬停时显示操作菜单 */}
            <div className="absolute top-full left-0 z-50 hidden group-hover:block">
              <div
                className="mt-1 p-2 rounded shadow-lg border"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  minWidth: '160px',
                }}
              >
                <div className="space-y-1">
                  {/* 连接/断开 */}
                  <button
                    onClick={() => server.state.connected ? onDisconnectServer(server.config.id) : onConnectServer(server.config.id)}
                    className="w-full flex items-center gap-2 px-2 py-1 text-xs rounded hover:bg-[var(--bg-overlay)]"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {server.state.connected ? (
                      <>
                        <WifiSlash size={12} />
                        <span>断开连接</span>
                      </>
                    ) : (
                      <>
                        <WifiHigh size={12} />
                        <span>连接</span>
                      </>
                    )}
                  </button>

                  {/* 重新连接 */}
                  <button
                    onClick={() => onReconnectServer(server.config.id)}
                    className="w-full flex items-center gap-2 px-2 py-1 text-xs rounded hover:bg-[var(--bg-overlay)]"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <Gear size={12} />
                    <span>重新连接</span>
                  </button>

                  {/* 移除 Server */}
                  <button
                    onClick={() => onRemoveServer(server.config.id)}
                    className="w-full flex items-center gap-2 px-2 py-1 text-xs rounded hover:bg-[var(--bg-overlay)]"
                    style={{ color: 'var(--status-danger)' }}
                  >
                    <X size={12} />
                    <span>移除 Server</span>
                  </button>
                </div>

                {/* Server 信息 */}
                <div className="mt-2 pt-2 border-t" style={{ borderColor: 'var(--border-default)' }}>
                  <div className="text-[10px] space-y-1" style={{ color: 'var(--text-tertiary)' }}>
                    <div>URL: {server.config.url}</div>
                    {stats && (
                      <>
                        <div>事件: {stats.totalEvents}</div>
                        <div>动作: {stats.totalActions}</div>
                        <div>术语: {stats.totalTerms}</div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* 添加 Server 按钮 */}
      <button
        onClick={() => setShowAddDialog(true)}
        className="flex items-center gap-1 px-2 py-2 transition-colors"
        style={{ color: 'var(--text-tertiary)' }}
        title="添加新 Server"
      >
        <Plus size={14} />
      </button>

      {/* 添加 Server 对话框 */}
      {showAddDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowAddDialog(false)}
          />
          <div
            className="relative p-4 rounded-lg shadow-xl border"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              width: '400px',
            }}
          >
            <h3 className="text-sm font-medium mb-4" style={{ color: 'var(--text-primary)' }}>
              添加新 Server
            </h3>

            <div className="space-y-3">
              <div>
                <label className="text-xs mb-1 block" style={{ color: 'var(--text-secondary)' }}>
                  Server ID
                </label>
                <input
                  type="text"
                  value={newServerConfig.id || ''}
                  onChange={(e) => setNewServerConfig((prev) => ({ ...prev, id: e.target.value }))}
                  className="w-full px-2 py-1.5 text-xs rounded border"
                  style={{
                    background: 'var(--bg-base)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                  placeholder="例如: my-server"
                />
              </div>

              <div>
                <label className="text-xs mb-1 block" style={{ color: 'var(--text-secondary)' }}>
                  显示名称
                </label>
                <input
                  type="text"
                  value={newServerConfig.name || ''}
                  onChange={(e) => setNewServerConfig((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-2 py-1.5 text-xs rounded border"
                  style={{
                    background: 'var(--bg-base)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                  placeholder="例如: My Server"
                />
              </div>

              <div>
                <label className="text-xs mb-1 block" style={{ color: 'var(--text-secondary)' }}>
                  服务器 URL
                </label>
                <input
                  type="text"
                  value={newServerConfig.url || ''}
                  onChange={(e) => setNewServerConfig((prev) => ({ ...prev, url: e.target.value }))}
                  className="w-full px-2 py-1.5 text-xs rounded border"
                  style={{
                    background: 'var(--bg-base)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                  placeholder="http://localhost:4502"
                />
              </div>

              <div>
                <label className="text-xs mb-1 block" style={{ color: 'var(--text-secondary)' }}>
                  图标
                </label>
                <select
                  value={newServerConfig.icon || 'Palette'}
                  onChange={(e) => setNewServerConfig((prev) => ({ ...prev, icon: e.target.value }))}
                  className="w-full px-2 py-1.5 text-xs rounded border"
                  style={{
                    background: 'var(--bg-base)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="Palette">调色板</option>
                  <option value="GitBranch">Git 分支</option>
                </select>
              </div>

              <div>
                <label className="text-xs mb-1 block" style={{ color: 'var(--text-secondary)' }}>
                  颜色
                </label>
                <input
                  type="color"
                  value={newServerConfig.color || '#3b82f6'}
                  onChange={(e) => setNewServerConfig((prev) => ({ ...prev, color: e.target.value }))}
                  className="w-full h-8 rounded border"
                  style={{
                    borderColor: 'var(--border-default)',
                  }}
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="autoConnect"
                  checked={newServerConfig.autoConnect ?? true}
                  onChange={(e) => setNewServerConfig((prev) => ({ ...prev, autoConnect: e.target.checked }))}
                  className="rounded"
                />
                <label htmlFor="autoConnect" className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  自动连接
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => setShowAddDialog(false)}
                className="px-3 py-1.5 text-xs rounded border"
                style={{
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-secondary)',
                }}
              >
                取消
              </button>
              <button
                onClick={handleAddServer}
                className="px-3 py-1.5 text-xs rounded"
                style={{
                  background: 'var(--accent)',
                  color: 'white',
                }}
                disabled={!newServerConfig.id || !newServerConfig.name || !newServerConfig.url}
              >
                添加
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
