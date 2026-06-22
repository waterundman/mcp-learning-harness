'use client';

import { useState, useCallback } from 'react';
import { 
  Network, 
  Lightning, 
  Gear, 
  Clock, 
  CheckCircle, 
  XCircle, 
  ArrowRight,
  ArrowClockwise,
  ToggleLeft,
  ToggleRight,
  Warning
} from '@phosphor-icons/react';
import { EmptyState } from './EmptyState';

// ── 类型定义 ──

type LLMProviderType = 'openai' | 'anthropic' | 'local';

interface LLMProviderStatus {
  type: LLMProviderType;
  name: string;
  available: boolean;
  lastChecked: string;
  latencyMs?: number;
}

interface LLMRouteLog {
  id: string;
  timestamp: string;
  request: string;
  provider: LLMProviderType;
  status: 'success' | 'error' | 'pending';
  latencyMs?: number;
  error?: string;
}

interface LLMRouterConfig {
  defaultProvider: LLMProviderType;
  fallbackProvider: LLMProviderType;
  autoSwitchEnabled: boolean;
  retryAttempts: number;
  timeoutMs: number;
  intentRecognitionEnabled: boolean;
}

interface LLMRouterPanelProps {
  providerStatuses?: LLMProviderStatus[];
  routeLogs?: LLMRouteLog[];
  currentConfig?: LLMRouterConfig;
  onConfigChange?: (config: LLMRouterConfig) => void;
  onRefreshStatus?: () => void;
  onClearLogs?: () => void;
}

// ── 默认配置 ──

const defaultConfig: LLMRouterConfig = {
  defaultProvider: 'openai',
  fallbackProvider: 'local',
  autoSwitchEnabled: true,
  retryAttempts: 3,
  timeoutMs: 30000,
  intentRecognitionEnabled: true,
};

// ── 模拟数据 ──

const mockProviderStatuses: LLMProviderStatus[] = [
  {
    type: 'openai',
    name: 'OpenAI GPT-4',
    available: true,
    lastChecked: new Date().toISOString(),
    latencyMs: 1200,
  },
  {
    type: 'anthropic',
    name: 'Anthropic Claude',
    available: true,
    lastChecked: new Date().toISOString(),
    latencyMs: 800,
  },
  {
    type: 'local',
    name: '本地模型',
    available: false,
    lastChecked: new Date().toISOString(),
  },
];

const mockRouteLogs: LLMRouteLog[] = [
  {
    id: 'log-1',
    timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    request: '创建一个立方体',
    provider: 'openai',
    status: 'success',
    latencyMs: 1200,
  },
  {
    id: 'log-2',
    timestamp: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
    request: '查询场景信息',
    provider: 'anthropic',
    status: 'success',
    latencyMs: 800,
  },
  {
    id: 'log-3',
    timestamp: new Date(Date.now() - 1000 * 60 * 1).toISOString(),
    request: '修改材质颜色',
    provider: 'openai',
    status: 'error',
    error: 'API 调用失败: 请求超时',
  },
];

// ── 辅助函数 ──

function getProviderIcon(type: LLMProviderType) {
  switch (type) {
    case 'openai':
      return '🤖';
    case 'anthropic':
      return '🧠';
    case 'local':
      return '💻';
    default:
      return '❓';
  }
}

function getStatusColor(status: 'success' | 'error' | 'pending') {
  switch (status) {
    case 'success':
      return 'var(--status-success)';
    case 'error':
      return 'var(--status-danger)';
    case 'pending':
      return 'var(--status-warning)';
    default:
      return 'var(--text-tertiary)';
  }
}

function formatTime(timestamp: string) {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('zh-CN', { 
    hour: '2-digit', 
    minute: '2-digit',
    second: '2-digit'
  });
}

function formatLatency(ms?: number) {
  if (!ms) return 'N/A';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

// ── 主组件 ──

export function LLMRouterPanel({
  providerStatuses = mockProviderStatuses,
  routeLogs = mockRouteLogs,
  currentConfig = defaultConfig,
  onConfigChange,
  onRefreshStatus,
  onClearLogs,
}: LLMRouterPanelProps) {
  const [config, setConfig] = useState<LLMRouterConfig>(currentConfig);
  const [activeTab, setActiveTab] = useState<'status' | 'logs' | 'config'>('status');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // 更新配置
  const updateConfig = useCallback((updates: Partial<LLMRouterConfig>) => {
    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    onConfigChange?.(newConfig);
  }, [config, onConfigChange]);

  // 刷新状态
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    onRefreshStatus?.();
    // 模拟刷新延迟
    setTimeout(() => {
      setIsRefreshing(false);
    }, 1000);
  }, [onRefreshStatus]);

  // 清除日志
  const handleClearLogs = useCallback(() => {
    onClearLogs?.();
  }, [onClearLogs]);

  // 如果没有提供商状态，显示空状态
  if (providerStatuses.length === 0) {
    return (
      <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
        <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border-default)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>LLM 路由</h2>
        </div>
        <div className="flex-1">
          <EmptyState
            icon={Network}
            title="LLM 路由未配置"
            description="配置 LLM 提供商以启用智能路由"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      {/* 头部 */}
      <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--border-default)' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Network size={16} style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>LLM 路由</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-1.5 rounded transition-colors"
              style={{ 
                background: 'var(--bg-overlay)', 
                color: 'var(--text-secondary)',
                opacity: isRefreshing ? 0.5 : 1 
              }}
              title="刷新状态"
            >
              <ArrowClockwise size={14} className={isRefreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </div>

      {/* 标签页导航 */}
      <div className="flex border-b" style={{ borderColor: 'var(--border-default)' }}>
        {[
          { id: 'status' as const, label: '状态', icon: Lightning },
          { id: 'logs' as const, label: '日志', icon: Clock },
          { id: 'config' as const, label: '配置', icon: Gear },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs transition-colors"
            style={{
              background: activeTab === tab.id ? 'var(--bg-overlay)' : 'transparent',
              color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-secondary)',
              borderBottom: activeTab === tab.id ? '1px solid var(--accent)' : '1px solid transparent',
            }}
          >
            <tab.icon size={12} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 内容区域 */}
      <div className="flex-1 overflow-y-auto">
        {/* 状态标签页 */}
        {activeTab === 'status' && (
          <div className="p-4 space-y-4">
            {/* 路由模式 */}
            <div className="p-3 rounded-lg border" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>路由模式</span>
                <button
                  onClick={() => updateConfig({ autoSwitchEnabled: !config.autoSwitchEnabled })}
                  className="flex items-center gap-1.5"
                  style={{ color: config.autoSwitchEnabled ? 'var(--status-success)' : 'var(--text-tertiary)' }}
                >
                  {config.autoSwitchEnabled ? (
                    <ToggleRight size={20} />
                  ) : (
                    <ToggleLeft size={20} />
                  )}
                  <span className="text-xs">
                    {config.autoSwitchEnabled ? '自动' : '手动'}
                  </span>
                </button>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                {config.autoSwitchEnabled 
                  ? '系统将根据提供商可用性和延迟自动选择最佳路由'
                  : '手动选择 LLM 提供商进行路由'}
              </p>
            </div>

            {/* 提供商状态列表 */}
            <div>
              <h3 className="text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                可用提供商
              </h3>
              <div className="space-y-2">
                {providerStatuses.map((provider) => (
                  <div
                    key={provider.type}
                    className="p-3 rounded-lg border"
                    style={{ 
                      borderColor: provider.available ? 'var(--border-default)' : 'var(--status-danger)',
                      background: 'var(--bg-surface)',
                      opacity: provider.available ? 1 : 0.6,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{getProviderIcon(provider.type)}</span>
                        <div>
                          <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                            {provider.name}
                          </div>
                          <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                            {provider.type.toUpperCase()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {provider.latencyMs && (
                          <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                            {formatLatency(provider.latencyMs)}
                          </span>
                        )}
                        <div
                          className="w-2 h-2 rounded-full"
                          style={{ 
                            background: provider.available ? 'var(--status-success)' : 'var(--status-danger)' 
                          }}
                        />
                      </div>
                    </div>
                    {!provider.available && (
                      <div className="mt-2 flex items-center gap-1 text-xs" style={{ color: 'var(--status-danger)' }}>
                        <Warning size={12} />
                        <span>提供商不可用</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 当前路由信息 */}
            <div className="p-3 rounded-lg border" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}>
              <h3 className="text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                当前路由配置
              </h3>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>默认提供商</span>
                  <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                    {getProviderIcon(config.defaultProvider)} {config.defaultProvider}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>回退提供商</span>
                  <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                    {getProviderIcon(config.fallbackProvider)} {config.fallbackProvider}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>意图识别</span>
                  <span className="text-xs font-medium" style={{ 
                    color: config.intentRecognitionEnabled ? 'var(--status-success)' : 'var(--status-danger)' 
                  }}>
                    {config.intentRecognitionEnabled ? '已启用' : '已禁用'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 日志标签页 */}
        {activeTab === 'logs' && (
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                路由日志
              </h3>
              <button
                onClick={handleClearLogs}
                className="text-xs px-2 py-1 rounded"
                style={{ background: 'var(--bg-overlay)', color: 'var(--text-secondary)' }}
              >
                清除日志
              </button>
            </div>

            {routeLogs.length === 0 ? (
              <div className="text-center py-8">
                <Clock size={24} style={{ color: 'var(--text-tertiary)', margin: '0 auto' }} />
                <p className="text-sm mt-2" style={{ color: 'var(--text-tertiary)' }}>
                  暂无路由日志
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {routeLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-lg border"
                    style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <div
                            className="w-2 h-2 rounded-full flex-shrink-0"
                            style={{ background: getStatusColor(log.status) }}
                          />
                          <span className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                            {log.request}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--text-tertiary)' }}>
                          <span>{formatTime(log.timestamp)}</span>
                          <span className="flex items-center gap-1">
                            {getProviderIcon(log.provider)}
                            {log.provider}
                          </span>
                          {log.latencyMs && (
                            <span>{formatLatency(log.latencyMs)}</span>
                          )}
                        </div>
                        {log.error && (
                          <div className="mt-1 text-xs flex items-center gap-1" style={{ color: 'var(--status-danger)' }}>
                            <XCircle size={12} />
                            <span>{log.error}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex-shrink-0 ml-2">
                        {log.status === 'success' ? (
                          <CheckCircle size={16} style={{ color: 'var(--status-success)' }} />
                        ) : log.status === 'error' ? (
                          <XCircle size={16} style={{ color: 'var(--status-danger)' }} />
                        ) : (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2" style={{ borderColor: 'var(--status-warning)' }} />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 配置标签页 */}
        {activeTab === 'config' && (
          <div className="p-4 space-y-4">
            <h3 className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              路由配置
            </h3>

            {/* 默认提供商 */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                默认提供商
              </label>
              <select
                value={config.defaultProvider}
                onChange={(e) => updateConfig({ defaultProvider: e.target.value as LLMProviderType })}
                className="w-full p-2 rounded border text-sm"
                style={{ 
                  background: 'var(--bg-surface)', 
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)' 
                }}
              >
                {providerStatuses.map((provider) => (
                  <option key={provider.type} value={provider.type}>
                    {getProviderIcon(provider.type)} {provider.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 回退提供商 */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                回退提供商
              </label>
              <select
                value={config.fallbackProvider}
                onChange={(e) => updateConfig({ fallbackProvider: e.target.value as LLMProviderType })}
                className="w-full p-2 rounded border text-sm"
                style={{ 
                  background: 'var(--bg-surface)', 
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)' 
                }}
              >
                {providerStatuses.map((provider) => (
                  <option key={provider.type} value={provider.type}>
                    {getProviderIcon(provider.type)} {provider.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 重试次数 */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                重试次数
              </label>
              <input
                type="number"
                value={config.retryAttempts}
                onChange={(e) => updateConfig({ retryAttempts: parseInt(e.target.value) || 0 })}
                min="0"
                max="10"
                className="w-full p-2 rounded border text-sm"
                style={{ 
                  background: 'var(--bg-surface)', 
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)' 
                }}
              />
            </div>

            {/* 超时时间 */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                超时时间 (ms)
              </label>
              <input
                type="number"
                value={config.timeoutMs}
                onChange={(e) => updateConfig({ timeoutMs: parseInt(e.target.value) || 30000 })}
                min="1000"
                max="120000"
                step="1000"
                className="w-full p-2 rounded border text-sm"
                style={{ 
                  background: 'var(--bg-surface)', 
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)' 
                }}
              />
            </div>

            {/* 意图识别 */}
            <div className="p-3 rounded-lg border" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    意图识别
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                    使用 LLM 识别用户意图以优化路由
                  </div>
                </div>
                <button
                  onClick={() => updateConfig({ intentRecognitionEnabled: !config.intentRecognitionEnabled })}
                  style={{ 
                    color: config.intentRecognitionEnabled ? 'var(--status-success)' : 'var(--text-tertiary)' 
                  }}
                >
                  {config.intentRecognitionEnabled ? (
                    <ToggleRight size={24} />
                  ) : (
                    <ToggleLeft size={24} />
                  )}
                </button>
              </div>
            </div>

            {/* 保存按钮 */}
            <button
              onClick={() => onConfigChange?.(config)}
              className="w-full py-2 rounded text-sm flex items-center justify-center gap-2"
              style={{ background: 'var(--accent)', color: 'var(--text-primary)' }}
            >
              <ArrowRight size={14} />
              保存配置
            </button>
          </div>
        )}
      </div>

      {/* 底部状态栏 */}
      <div className="px-4 py-2 border-t" style={{ borderColor: 'var(--border-default)' }}>
        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-tertiary)' }}>
          <span>
            {providerStatuses.filter(p => p.available).length}/{providerStatuses.length} 提供商可用
          </span>
          <span>
            模式: {config.autoSwitchEnabled ? '自动路由' : '手动路由'}
          </span>
        </div>
      </div>
    </div>
  );
}