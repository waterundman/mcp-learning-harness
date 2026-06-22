'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { Lightning, Palette, GitBranch, Brain, Exam, BookOpen, MagnifyingGlass, MapTrifold, SidebarSimple, X, ChalkboardTeacher, Network } from '@phosphor-icons/react';
import { EmptyState } from '../components/EmptyState';
import { useSocket } from '../hooks/useSocket';
import { useQuiz } from '../hooks/useQuiz';
import { TraceLog } from '../components/TraceLog';
import { ActionFlowGraph } from '../components/ActionFlowGraph';
import { TermCards } from '../components/TermCards';
import { LearningPanel } from '../components/LearningPanel';
import { ConceptGraphView } from '../components/ConceptGraphView';
import { GraphLegend, type NodeType as LegendNodeType } from '../components/GraphLegend';
import { QuizPanel } from '../components/QuizPanel';
import { TeachBackPanel } from '../components/TeachBackPanel';
import { LLMRouterPanel } from '../components/LLMRouterPanel';
import { BlenderOperationPanel } from '../components/BlenderOperationPanel';
import { BlenderSceneTree } from '../components/BlenderSceneTree';
import { GitHubOperationPanel } from '../components/GitHubOperationPanel';
import type { ExecutionEvent } from '../lib/types';
import { generateSessionReport, downloadSessionReport } from '../lib/session-report';
import { recordSuccess, recordFailure } from '../lib/mastery-tracker';
import { AnimatePresence, motion } from 'motion/react';

// ── 标签页定义 ──
type TabId = 'operations' | 'blender' | 'github' | 'knowledge' | 'quiz' | 'teach-back' | 'llm-router';

interface TabDef {
  id: TabId;
  label: string;
  icon: React.ComponentType<Record<string, unknown>>;
  accent: string;
  tier: 'primary' | 'secondary' | 'learning';
}

const TABS: TabDef[] = [
  { id: 'operations', label: '操作流',   icon: Lightning, accent: 'var(--accent)',          tier: 'primary' },
  { id: 'blender',    label: 'Blender', icon: Palette,   accent: 'var(--status-warning)',    tier: 'secondary' },
  { id: 'github',     label: 'GitHub',  icon: GitBranch, accent: 'var(--status-credential)', tier: 'secondary' },
  { id: 'knowledge',  label: '知识图谱', icon: Brain,     accent: 'var(--status-success)',    tier: 'learning' },
  { id: 'quiz',       label: '测验',    icon: Exam,      accent: 'var(--status-danger)',     tier: 'learning' },
  { id: 'teach-back', label: '教学',    icon: ChalkboardTeacher, accent: 'var(--status-credential)', tier: 'learning' },
  { id: 'llm-router', label: 'LLM路由', icon: Network,    accent: 'var(--status-success)',    tier: 'secondary' },
];

// ── 侧边面板定义 ──
type SidePanel = 'terms' | 'details' | 'graph-legend';

export default function Home() {
  const { connected, events, actions, terms, coachMessages, learningPath, clearEvents } = useSocket();
  const { questions, currentResult, loading, generateQuiz, submitAnswer } = useQuiz();
  const [selectedEvent, setSelectedEvent] = useState<ExecutionEvent | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('operations');
  const [sidePanel, setSidePanel] = useState<SidePanel>('terms');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedConceptKey, setSelectedConceptKey] = useState<string | null>(null);
  const [visibleNodeTypes, setVisibleNodeTypes] = useState<Set<LegendNodeType>>(
    new Set(['action', 'object', 'term', 'concept', 'risk', 'exercise'])
  );

  const handleEventSelect = useCallback((event: ExecutionEvent) => {
    setSelectedEvent(event);
    setSidePanel('details');
    setDrawerOpen(true);
  }, []);

  const handleStartQuiz = useCallback((conceptKey: string) => {
    setSelectedConceptKey(conceptKey);
    setActiveTab('quiz');
    generateQuiz(conceptKey);
  }, [generateQuiz]);

  const handleQuizSubmit = useCallback(async (questionId: string, conceptKey: string, selectedIndex: number) => {
    const result = await submitAnswer(questionId, conceptKey, selectedIndex, 'default-user');
    if (result) {
      if (result.correct) {
        recordSuccess(conceptKey);
      } else {
        recordFailure(conceptKey);
      }
    }
  }, [submitAnswer]);

  const handleGenerateReport = useCallback(() => {
    const report = generateSessionReport({ events, actions, terms, coachMessages });
    downloadSessionReport(report);
  }, [events, actions, terms, coachMessages]);

  // ── Activity dot state ──
  const [hasNewBlender, setHasNewBlender] = useState(false);
  const [hasNewGithub, setHasNewGithub] = useState(false);

  useEffect(() => {
    if (activeTab === 'blender') setHasNewBlender(false);
    if (activeTab === 'github') setHasNewGithub(false);
  }, [activeTab]);

  // ── Keyboard shortcuts (1-5 for tab switching) ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const index = parseInt(e.key) - 1;
      if (index >= 0 && index < TABS.length) {
        setActiveTab(TABS[index].id);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // ── 过滤 Blender/GitHub 事件 ──
  const blenderEvents = useMemo(
    () => events.filter((e) => e.serverId === 'blender'),
    [events]
  );
  const githubEvents = useMemo(
    () => events.filter((e) => e.serverId === 'github'),
    [events]
  );

  // ── Blender 操作列表 ──
  const blenderOps = useMemo(
    () =>
      blenderEvents
        .filter((e) => e.direction === 'request_out')
        .map((e) => ({
          id: e.eventId,
          timestamp: e.timestamp,
          intent: (e.normalized.intent as string) ?? e.rpcMethod,
          bpyOperation: (e.normalized.toolName as string) ?? e.rpcMethod,
          riskLevel: e.riskLevel ?? 'read',
          code: e.normalized.code as string | undefined,
        })),
    [blenderEvents]
  );

  // ── GitHub 操作列表 ──
  const githubOps = useMemo(
    () =>
      githubEvents
        .filter((e) => e.direction === 'request_out')
        .map((e) => ({
          id: e.eventId,
          timestamp: e.timestamp,
          intent: (e.normalized.intent as string) ?? e.rpcMethod,
          toolName: (e.normalized.toolName as string) ?? e.rpcMethod,
          riskLevel: e.riskLevel ?? 'read',
          args: e.normalized.arguments as Record<string, unknown> | undefined,
        })),
    [githubEvents]
  );

  // ── 可测验的概念列表 ──
  const availableConcepts = useMemo(() => {
    const keys = new Set<string>();
    for (const term of terms) {
      keys.add(`term:${term.normalized || term.surface}`);
    }
    for (const action of actions) {
      keys.add(`action:${action.intent || action.actionId}`);
    }
    return Array.from(keys).sort();
  }, [terms, actions]);

  // ── Track new events for activity dots ──
  useEffect(() => {
    if (blenderOps.length > 0 && activeTab !== 'blender') setHasNewBlender(true);
  }, [blenderOps.length, activeTab]);

  useEffect(() => {
    if (githubOps.length > 0 && activeTab !== 'github') setHasNewGithub(true);
  }, [githubOps.length, activeTab]);

  // ── Blender 场景树（模拟数据，实际从 get_scene_info 解析） ──
  const sceneObjects = useMemo(() => {
    const sceneEvent = blenderEvents.find(
      (e) => e.direction === 'response_in' && e.rpcMethod === 'tools/call' && e.normalized.toolName === 'get_scene_info'
    );
    if (sceneEvent?.normalized.result) {
      // 尝试从结果解析对象列表
      try {
        const result = sceneEvent.normalized.result as Record<string, unknown>;
        if (Array.isArray(result.objects)) {
          return result.objects as Array<{ name: string; type: string }>;
        }
      } catch {
        // 忽略解析错误
      }
    }
    return [];
  }, [blenderEvents]);

  const toggleNodeType = useCallback((type: LegendNodeType) => {
    setVisibleNodeTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden" style={{ background: 'var(--bg-base)' }}>
      {/* ═══════════════════════════════════════════════════════════════
          HEADER — 顶部导航 (slim)
          ═══════════════════════════════════════════════════════════════ */}
      <header
        className="h-12 flex items-center justify-between px-4 border-b flex-shrink-0"
        style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}
      >
        {/* 左侧: 连接状态 + 品牌名 */}
        <div className="flex items-center gap-2">
          <div
            className="w-2 h-2 rounded-full animate-pulse-glow"
            style={{
              background: connected ? 'var(--status-success)' : 'var(--status-danger)',
            }}
          />
          <span
            className="font-sans font-semibold tracking-tight text-sm"
            style={{ color: 'var(--text-primary)' }}
          >
            MCP Learning Harness
          </span>
        </div>

        {/* 右侧: 标签页导航 */}
        <nav className="flex items-center gap-0.5">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="relative flex items-center gap-1.5 px-3 py-2 transition-all duration-200"
                style={{
                  background: isActive ? 'var(--bg-base)' : 'transparent',
                  color: isActive ? tab.accent : tab.tier === 'primary' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  borderBottom: isActive ? `2px solid ${tab.accent}` : '2px solid transparent',
                  fontWeight: tab.tier === 'primary' ? 600 : 500,
                  fontSize: tab.tier === 'primary' ? '0.875rem' : '0.75rem',
                  opacity: !isActive && tab.tier === 'secondary' ? 0.8 : 1,
                }}
              >
                <tab.icon size={14} weight="duotone" />
                <span>{tab.label}</span>
                {tab.id === 'blender' && hasNewBlender && (
                  <div className="w-1.5 h-1.5 rounded-full animate-pulse-dot" style={{ background: tab.accent }} />
                )}
                {tab.id === 'github' && hasNewGithub && (
                  <div className="w-1.5 h-1.5 rounded-full animate-pulse-dot" style={{ background: tab.accent }} />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* ═══════════════════════════════════════════════════════════════
          MAIN — 主内容区
          ═══════════════════════════════════════════════════════════════ */}
      <div className="flex-1 flex overflow-hidden">
        {/* ─────────────────────────────────────────────────────────
            左侧边栏: 可折叠
            ───────────────────────────────────────────────────────── */}
        <aside
          className={`hidden md:flex flex-shrink-0 border-r flex-col transition-all duration-200 ${leftCollapsed ? 'w-12' : 'w-60'}`}
          style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}
        >
          {/* 折叠/展开按钮 */}
          <div
            className="flex items-center justify-center h-9 border-b flex-shrink-0 cursor-pointer"
            style={{ borderColor: 'var(--border-default)' }}
            onClick={() => setLeftCollapsed((v) => !v)}
          >
            <SidebarSimple
              size={16}
              style={{ color: 'var(--text-secondary)', transform: leftCollapsed ? 'rotate(180deg)' : 'none', transition: 'transform 200ms' }}
            />
          </div>
          {!leftCollapsed && (
            <TraceLog
              events={events}
              onSelect={handleEventSelect}
              selectedEventId={selectedEvent?.eventId}
            />
          )}
        </aside>

        {/* ─────────────────────────────────────────────────────────
            中央区域: 标签页内容 (弹性)
            ───────────────────────────────────────────────────────── */}
        <main className="flex-1 flex flex-col overflow-hidden relative">
          <AnimatePresence mode="wait">
            {activeTab === 'operations' && (
              <motion.div
                key="operations"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex-1 relative"
              >
                <ActionFlowGraph
                  events={events}
                  actions={actions}
                  onNodeClick={(id) => {
                    const event = events.find((e) => e.eventId === id);
                    if (event) handleEventSelect(event);
                  }}
                />
              </motion.div>
            )}

            {activeTab === 'blender' && (
              <motion.div
                key="blender"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex-1 flex overflow-hidden"
              >
                <div className="flex-1 overflow-hidden">
                  <BlenderOperationPanel operations={blenderOps} />
                </div>
                <div className="w-72 border-l overflow-hidden" style={{ borderColor: 'var(--border-default)' }}>
                  <BlenderSceneTree objects={sceneObjects} />
                </div>
              </motion.div>
            )}

            {activeTab === 'github' && (
              <motion.div
                key="github"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex-1 overflow-hidden"
              >
                <GitHubOperationPanel operations={githubOps} />
              </motion.div>
            )}

            {activeTab === 'knowledge' && (
              <motion.div
                key="knowledge"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex-1 flex overflow-hidden"
              >
                <div className="flex-1 relative">
                  <ConceptGraphView />
                </div>
                <div className="w-48 border-l p-2 overflow-y-auto" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}>
                  <GraphLegend visibleTypes={visibleNodeTypes} onToggle={toggleNodeType} />
                </div>
              </motion.div>
            )}

            {activeTab === 'quiz' && (
              <motion.div
                key="quiz"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex-1 overflow-hidden flex flex-col"
              >
                {/* Concept selector bar */}
                {questions.length === 0 && availableConcepts.length > 0 && (
                  <div className="px-3 py-2 border-b flex flex-wrap gap-1.5 items-center" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}>
                    <span className="text-[11px] font-medium mr-1" style={{ color: 'var(--text-secondary)' }}>选择概念:</span>
                    {availableConcepts.slice(0, 12).map((key) => (
                      <button
                        key={key}
                        onClick={() => handleStartQuiz(key)}
                        className="px-2 py-0.5 rounded text-[11px] transition-colors"
                        style={{
                          background: selectedConceptKey === key ? 'var(--accent)' : 'var(--bg-overlay)',
                          color: selectedConceptKey === key ? 'var(--text-primary)' : 'var(--text-secondary)',
                        }}
                      >
                        {key.replace(/^(action|term):/, '')}
                      </button>
                    ))}
                    {availableConcepts.length > 12 && (
                      <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                        +{availableConcepts.length - 12} 更多
                      </span>
                    )}
                  </div>
                )}
                <div className="flex-1 overflow-hidden">
                  <QuizPanel
                    questions={questions}
                    result={currentResult}
                    onSubmit={handleQuizSubmit}
                    loading={loading}
                  />
                </div>
              </motion.div>
            )}

            {activeTab === 'teach-back' && (
              <motion.div
                key="teach-back"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex-1 overflow-hidden"
              >
                <TeachBackPanel events={events} actions={actions} />
              </motion.div>
            )}

            {activeTab === 'llm-router' && (
              <motion.div
                key="llm-router"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex-1 overflow-hidden"
              >
                <LLMRouterPanel />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* ─────────────────────────────────────────────────────────
            右侧抽屉: 上下文面板 (按需打开)
            ───────────────────────────────────────────────────────── */}
        <AnimatePresence>
          {drawerOpen && (
            <motion.aside
              key="drawer"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 360, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="hidden lg:flex flex-shrink-0 border-l flex-col overflow-hidden"
              style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}
            >
              {/* 抽屉头部: 关闭按钮 + 面板切换 */}
              <div className="flex items-center border-b flex-shrink-0" style={{ borderColor: 'var(--border-default)' }}>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center justify-center w-8 h-8 flex-shrink-0 transition-colors"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <X size={14} />
                </button>
                {[
                  { id: 'terms' as SidePanel, label: '术语', icon: BookOpen },
                  { id: 'details' as SidePanel, label: '详情', icon: MagnifyingGlass },
                  { id: 'graph-legend' as SidePanel, label: '图例', icon: MapTrifold },
                ].map((panel) => (
                  <button
                    key={panel.id}
                    onClick={() => setSidePanel(panel.id)}
                    className="flex-1 flex items-center justify-center gap-1 py-2 text-[10px] transition-colors"
                    style={{
                      background: sidePanel === panel.id ? 'var(--bg-overlay)' : 'transparent',
                      color: sidePanel === panel.id ? 'var(--accent)' : 'var(--text-secondary)',
                      borderBottom: sidePanel === panel.id ? '1px solid var(--accent)' : '1px solid transparent',
                      fontFamily: 'var(--font-sans)',
                    }}
                  >
                    <panel.icon size={12} />
                    <span>{panel.label}</span>
                  </button>
                ))}
              </div>

              {/* 抽屉内容 */}
              <div className="flex-1 overflow-hidden">
                {sidePanel === 'terms' && <TermCards terms={terms} />}
                {sidePanel === 'details' && (
                  <div className="p-3 h-full overflow-y-auto">
                    {selectedEvent ? (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{
                              background:
                                selectedEvent.direction === 'request_out'
                                  ? 'var(--accent)'
                                  : 'var(--status-success)',
                            }}
                          />
                          <span
                            className="text-sm font-medium"
                            style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-primary)' }}
                          >
                            {selectedEvent.rpcMethod}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {[
                            { label: 'SERVER', value: selectedEvent.serverId },
                            { label: 'TRANSPORT', value: selectedEvent.transport },
                            { label: 'DIRECTION', value: selectedEvent.direction },
                            { label: 'TIME', value: new Date(selectedEvent.timestamp).toLocaleString() },
                            ...(selectedEvent.riskLevel
                              ? [{ label: 'RISK', value: selectedEvent.riskLevel }]
                              : []),
                          ].map(({ label, value }) => (
                            <div key={label} className="flex items-center justify-between">
                              <span
                                className="text-[11px] font-medium"
                                style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}
                              >
                                {label}
                              </span>
                              <span
                                className="text-xs"
                                style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}
                              >
                                {value}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="h-px" style={{ background: 'var(--border-default)' }} />
                        <div>
                          <div
                            className="text-[11px] font-medium mb-1.5"
                            style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)' }}
                          >
                            NORMALIZED
                          </div>
                          <pre
                            className="text-[11px] p-2 rounded overflow-x-auto"
                            style={{
                              background: 'var(--bg-base)',
                              color: 'var(--text-primary)',
                              fontFamily: 'var(--font-mono)',
                              border: '1px solid var(--border-default)',
                            }}
                          >
                            {JSON.stringify(selectedEvent.normalized, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <div
                            className="text-[11px] font-medium mb-1.5"
                            style={{ color: 'var(--status-warning)', fontFamily: 'var(--font-sans)' }}
                          >
                            RAW FRAME
                          </div>
                          <pre
                            className="text-[11px] p-2 rounded overflow-x-auto max-h-48"
                            style={{
                              background: 'var(--bg-base)',
                              color: 'var(--text-secondary)',
                              fontFamily: 'var(--font-mono)',
                              border: '1px solid var(--border-default)',
                            }}
                          >
                            {JSON.stringify(selectedEvent.rawFrame, null, 2)}
                          </pre>
                        </div>
                      </div>
                    ) : (
                      <EmptyState
                        icon={MagnifyingGlass}
                        title="选择事件查看详情"
                        description="点击左侧事件流中的事件"
                        illustration={
                          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="opacity-25">
                            <circle cx="20" cy="20" r="12" stroke="var(--text-tertiary)" strokeWidth="1" />
                            <line x1="20" y1="4" x2="20" y2="16" stroke="var(--text-tertiary)" strokeWidth="1" />
                            <line x1="20" y1="24" x2="20" y2="36" stroke="var(--text-tertiary)" strokeWidth="1" />
                            <line x1="4" y1="20" x2="16" y2="20" stroke="var(--text-tertiary)" strokeWidth="1" />
                            <line x1="24" y1="20" x2="36" y2="20" stroke="var(--text-tertiary)" strokeWidth="1" />
                          </svg>
                        }
                      />
                    )}
                  </div>
                )}
                {sidePanel === 'graph-legend' && (
                  <div className="p-2">
                    <GraphLegend visibleTypes={visibleNodeTypes} onToggle={toggleNodeType} />
                  </div>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          FOOTER — 底部状态栏
          ═══════════════════════════════════════════════════════════════ */}
      <LearningPanel
        totalEvents={events.length}
        totalActions={actions.length}
        totalTerms={terms.length}
        connected={connected}
        onClear={clearEvents}
        learningPath={learningPath}
        onStartQuiz={handleStartQuiz}
        events={events}
        actions={actions}
        terms={terms}
        coachMessages={coachMessages}
        onGenerateReport={handleGenerateReport}
      />
    </div>
  );
}
