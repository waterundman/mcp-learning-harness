import type { ActionType, RiskLevel } from '../types.js';
import type { ActionRule } from './rules.js';
import { assessBlenderCodeRisk, extractBpyOperation } from '../security/blender-policies.js';

export const blenderRules: ActionRule[] = [
  {
    name: 'blender_execute_code',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'execute_blender_code',
    interpret: (e) => {
      const code = (e.normalized.arguments as Record<string, unknown>)?.code as string ?? '';
      const bpyOp = extractBpyOperation(code);
      const risk = assessBlenderCodeRisk(code);

      let actionType: ActionType = 'configure';
      let intent = '执行 Blender Python 代码';

      if (bpyOp) {
        if (bpyOp.includes('primitive_')) {
          actionType = 'create';
          intent = `创建基础几何体: ${bpyOp}`;
        } else if (bpyOp.includes('transform')) {
          actionType = 'update';
          intent = `变换操作: ${bpyOp}`;
        } else if (bpyOp.includes('delete') || bpyOp.includes('remove')) {
          actionType = 'delete';
          intent = `删除操作: ${bpyOp}`;
        } else if (bpyOp.includes('render')) {
          actionType = 'read';
          intent = `渲染操作: ${bpyOp}`;
        } else {
          intent = `Blender 操作: ${bpyOp}`;
        }
      }

      return {
        actionType,
        intent,
        objects: ['blender_scene'],
        parameters: { code, bpyOperation: bpyOp },
        riskLevel: risk,
        confidence: bpyOp ? 0.85 : 0.50,
        serverFamily: 'blender',
      };
    },
  },
  {
    name: 'blender_get_scene',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'get_scene_info',
    interpret: () => ({
      actionType: 'read' as ActionType,
      intent: '获取 Blender 场景信息',
      objects: ['blender_scene'],
      parameters: {},
      riskLevel: 'read' as RiskLevel,
      confidence: 0.99,
      serverFamily: 'blender',
    }),
  },
  {
    name: 'blender_get_object',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'get_object_info',
    interpret: (e) => ({
      actionType: 'read' as ActionType,
      intent: '获取 Blender 对象信息',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.object_name as string ?? 'unknown'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read' as RiskLevel,
      confidence: 0.95,
      serverFamily: 'blender',
    }),
  },
  {
    name: 'blender_download_asset',
    match: (e) => e.rpcMethod === 'tools/call' && (e.normalized.toolName === 'blender_download_polyhaven_asset' || e.normalized.toolName === 'blender_download_sketchfab_model'),
    interpret: (e) => ({
      actionType: 'create' as ActionType,
      intent: '下载并导入资产',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.asset_id as string ?? (e.normalized.arguments as Record<string, unknown>)?.uid as string ?? 'unknown'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write' as RiskLevel,
      confidence: 0.90,
      serverFamily: 'blender',
    }),
  },
  {
    name: 'blender_generate_model',
    match: (e) => e.rpcMethod === 'tools/call' && typeof e.normalized.toolName === 'string' && e.normalized.toolName.startsWith('blender_generate_'),
    interpret: (e) => ({
      actionType: 'create' as ActionType,
      intent: 'AI 生成 3D 模型',
      objects: ['generated_model'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write' as RiskLevel,
      confidence: 0.80,
      serverFamily: 'blender',
    }),
  },
  {
    name: 'blender_set_texture',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'blender_set_texture',
    interpret: (e) => ({
      actionType: 'update' as ActionType,
      intent: '应用纹理到对象',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.object_name as string ?? 'unknown'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write' as RiskLevel,
      confidence: 0.90,
      serverFamily: 'blender',
    }),
  },
  {
    name: 'blender_search_assets',
    match: (e) => e.rpcMethod === 'tools/call' && typeof e.normalized.toolName === 'string' && e.normalized.toolName.startsWith('blender_search_'),
    interpret: (e) => ({
      actionType: 'search' as ActionType,
      intent: '搜索资产库',
      objects: [],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read' as RiskLevel,
      confidence: 0.95,
      serverFamily: 'blender',
    }),
  },
  {
    name: 'blender_get_status',
    match: (e) => e.rpcMethod === 'tools/call' && typeof e.normalized.toolName === 'string' && e.normalized.toolName.includes('_status'),
    interpret: () => ({
      actionType: 'read' as ActionType,
      intent: '查询服务状态',
      objects: [],
      parameters: {},
      riskLevel: 'read' as RiskLevel,
      confidence: 0.99,
      serverFamily: 'blender',
    }),
  },
];
