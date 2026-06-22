'use client';

import { useState, useCallback } from 'react';
import { 
  HardDrives, 
  WifiHigh, 
  WifiSlash, 
  Gear, 
  Trash, 
  Plus,
  ChartLine,
  Clock,
  Pulse
} from '@phosphor-icons/react';
import type { ServerInstance, ServerConfig, ServerStats } from '../lib/server-types';

interface ServerManagerPanelProps {
  servers: ServerInstance[];
  serverStats: ServerStats[];
  onConnectServer: (serverId: string) => void;
  onDisconnectServer: (serverId: string) => void;
  onReconnectServer: (serverId: string) => void;
  onRemoveServer: (serverId: string) => void;
  onAddServer: (config: ServerConfig) => void;
}

export function ServerManagerPanel({
  servers,
  serverStats,
  onConnectServer,
  onDisconnectServer,
  onReconnectServer,
  onRemoveServer,
  onAddServer,
}: ServerManagerPanelProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newConfig, setNewConfig] = useState<Partial<ServerConfig>>({
    id: '',
    name: '',
    url: 'http://localhost:4502',
    icon: 'Palette',
    color: 'var(--accent)',
    enabled: true,
    autoConnect: true,
  });

  const handleAddServer = useCallback(() => {
    if (newConfig.id && newConfig.name && newConfig.url) {
      onAddServer(newConfig as ServerConfig);
      setNewConfig({
        id: '',
        name: '',
        url: 'http://localhost:4502',
        icon: 'Palette',
        color: 'var(--accent)',
        enabled: true,
        autoConnect: true,
      });
      setShowAddForm(false);
    }
  }, [newConfig, onAddServer]);

  const getStatsForServer = (serverId: string): ServerStats | undefined => {
    return serverStats.find((s) => s.serverId === serverId);
  };

  const formatTime = (timestamp: string | null): string => {
    if (!timestamp) return '未知';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return '刚刚';
    if (diffMins < 60) return `${diffMins} 分钟前`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} 小时前`;
    return `${Math.floor(diffHours / 24)} 天前`;
  };

  return (
    <div className="p-3 space-y-4">
      {/* 标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HardDrives size={16} style={{ color: 'var(--accent)' }} />
          <h3 className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            Server 管理
          </h3>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-1 px-2 py-1 text-xs rounded"
          style={{
            background: 'var(--accent)',
            color: 'white',
          }}
        >
          <Plus size={12} />
          <span>添加 Server</span>
        </button>
      </div>

      {/* Server 列表 */}
      <div className="space-y-2">
        {servers.map((server) => {
          const stats = getStatsForServer(server.config.id);
          
          return (
            <div
              key={server.config.id}
              className="p-3 rounded border"
              style={{
                borderColor: 'var(--border-default)',
                background: 'var(--bg-surface)',
              }}
            >
              {/* Server 头部 */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full"
                    style={{
                      background: server.state.connected ? 'var(--status-success)' : 'var(--status-danger)',
                    }}
                  />
                  <span
                    className="text-sm font-medium"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {server.config.name}
                  </span>
                  <span
                    className="text-[10px] px-1.5 py-0.5 rounded"
                    style={{
                      background: 'var(--bg-overlay)',
                      color: 'var(--text-tertiary)',
                    }}
                  >
                    {server.config.id}
                  </span>
                </div>
                
                <div className="flex items-center gap-1">
                  {server.state.connected ? (
                    <button
                      onClick={() => onDisconnectServer(server.config.id)}
                      className="p-1 rounded hover:bg-[var(--bg-overlay)]"
                      style={{ color: 'var(--status-danger)' }}
                      title="断开连接"
                    >
                      <WifiSlash size={14} />
                    </button>
                  ) : (
                    <button
                      onClick={() => onConnectServer(server.config.id)}
                      className="p-1 rounded hover:bg-[var(--bg-overlay)]"
                      style={{ color: 'var(--status-success)' }}
                      title="连接"
                    >
                      <WifiHigh size={14} />
                    </button>
                  )}
                  
                  <button
                    onClick={() => onReconnectServer(server.config.id)}
                    className="p-1 rounded hover:bg-[var(--bg-overlay)]"
                    style={{ color: 'var(--text-secondary)' }}
                    title="重新连接"
                  >
                    <Gear size={14} />
                  </button>
                  
                  <button
                    onClick={() => onRemoveServer(server.config.id)}
                    className="p-1 rounded hover:bg-[var(--bg-overlay)]"
                    style={{ color: 'var(--status-danger)' }}
                    title="移除"
                  >
                    <Trash size={14} />
                  </button>
                </div>
              </div>

              {/* Server 信息 */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span style={{ color: 'var(--text-tertiary)' }}>URL:</span>
                  <span className="ml-1" style={{ color: 'var(--text-secondary)' }}>
                    {server.config.url}
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)' }}>状态:</span>
                  <span className="ml-1" style={{ color: server.state.connected ? 'var(--status-success)' : 'var(--status-danger)' }}>
                    {server.state.connected ? '已连接' : '未连接'}
                  </span>
                </div>
              </div>

              {/* 统计信息 */}
              {stats && (
                <div className="mt-2 pt-2 border-t" style={{ borderColor: 'var(--border-default)' }}>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex items-center gap-1">
                      <ChartLine size={10} style={{ color: 'var(--text-tertiary)' }} />
                      <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                        {stats.totalEvents} 事件
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Pulse size={10} style={{ color: 'var(--text-tertiary)' }} />
                      <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                        {stats.totalActions} 动作
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock size={10} style={{ color: 'var(--text-tertiary)' }} />
                      <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                        {formatTime(stats.lastActivity)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* 自定义规则数 */}
              <div className="mt-2 pt-2 border-t" style={{ borderColor: 'var(--border-default)' }}>
                <div className="flex items-center justify-between text-[10px]">
                  <span style={{ color: 'var(--text-tertiary)' }}>
                    自定义教练规则: {server.customRules.length}
                  </span>
                  <span style={{ color: 'var(--text-tertiary)' }}>
                    术语词典: {server.termDictionary.size}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 添加 Server 表单 */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowAddForm(false)}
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
                  Server ID *
                </label>
                <input
                  type="text"
                  value={newConfig.id || ''}
                  onChange={(e) => setNewConfig((prev) => ({ ...prev, id: e.target.value }))}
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
                  显示名称 *
                </label>
                <input
                  type="text"
                  value={newConfig.name || ''}
                  onChange={(e) => setNewConfig((prev) => ({ ...prev, name: e.target.value }))}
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
                  服务器 URL *
                </label>
                <input
                  type="text"
                  value={newConfig.url || ''}
                  onChange={(e) => setNewConfig((prev) => ({ ...prev, url: e.target.value }))}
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
                  颜色
                </label>
                <input
                  type="color"
                  value={newConfig.color || '#3b82f6'}
                  onChange={(e) => setNewConfig((prev) => ({ ...prev, color: e.target.value }))}
                  className="w-full h-8 rounded border"
                  style={{
                    borderColor: 'var(--border-default)',
                  }}
                />
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="enabled"
                    checked={newConfig.enabled ?? true}
                    onChange={(e) => setNewConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
                    className="rounded"
                  />
                  <label htmlFor="enabled" className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    启用
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="autoConnect"
                    checked={newConfig.autoConnect ?? true}
                    onChange={(e) => setNewConfig((prev) => ({ ...prev, autoConnect: e.target.checked }))}
                    className="rounded"
                  />
                  <label htmlFor="autoConnect" className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    自动连接
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => setShowAddForm(false)}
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
                disabled={!newConfig.id || !newConfig.name || !newConfig.url}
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
