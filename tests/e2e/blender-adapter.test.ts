import { describe, it, expect } from 'vitest';
import { assessBlenderCodeRisk, extractBpyOperation } from '../../packages/proxy/src/security/blender-policies.js';
import { blenderRules, } from '../../packages/proxy/src/interpreter/blender-rules.js';
import { lookupBlenderTerm, searchBlenderTerms, blenderTerms } from '../../packages/proxy/src/term-scanner/blender-dictionary.js';
import { BLENDER_TOOLS } from '../../packages/proxy/src/servers/blender-config.js';
import type { ExecutionEvent } from '../../packages/proxy/src/types.js';
import { randomUUID } from 'node:crypto';

function createMockBlenderEvent(toolName: string, args: Record<string, unknown> = {}): ExecutionEvent {
  return {
    eventId: randomUUID(),
    timestamp: new Date().toISOString(),
    rpcMethod: 'tools/call',
    serverId: 'blender',
    requestId: null,
    taskId: null,
    parentEventId: null,
    transport: 'stdio',
    direction: 'request_out',
    sessionId: randomUUID(),
    traceId: randomUUID(),
    normalized: { toolName, arguments: args },
    rawFrame: {},
    riskLevel: null,
  };
}

describe('Blender Adapter', () => {
  describe('Security Policies', () => {
    it('should detect dangerous code', () => {
      expect(assessBlenderCodeRisk('import os; os.system("rm -rf /")')).toBe('destructive');
      expect(assessBlenderCodeRisk('bpy.ops.wm.quit_blender()')).toBe('destructive');
      expect(assessBlenderCodeRisk('import subprocess')).toBe('destructive');
    });

    it('should detect write operations', () => {
      expect(assessBlenderCodeRisk('bpy.ops.mesh.primitive_cube_add()')).toBe('write');
      expect(assessBlenderCodeRisk('bpy.data.materials.new("Mat")')).toBe('write');
    });

    it('should allow read operations', () => {
      expect(assessBlenderCodeRisk('print(bpy.context.scene.name)')).toBe('read');
      expect(assessBlenderCodeRisk('bpy.data.objects.keys()')).toBe('read');
    });

    it('should extract bpy operations', () => {
      expect(extractBpyOperation('bpy.ops.mesh.primitive_cube_add()')).toBe('mesh.primitive_cube_add');
      expect(extractBpyOperation('bpy.ops.transform.translate()')).toBe('transform.translate');
      expect(extractBpyOperation('print("hello")')).toBeNull();
    });
  });

  describe('Blender Rules', () => {
    it('should match execute_blender_code', () => {
      const event = createMockBlenderEvent('execute_blender_code', { code: 'bpy.ops.mesh.primitive_uv_sphere_add()' });
      const rule = blenderRules.find((r) => r.match(event));
      expect(rule).toBeDefined();
      expect(rule!.name).toBe('blender_execute_code');
    });

    it('should match get_scene_info', () => {
      const event = createMockBlenderEvent('get_scene_info');
      const rule = blenderRules.find((r) => r.match(event));
      expect(rule).toBeDefined();
      expect(rule!.name).toBe('blender_get_scene');
    });

    it('should interpret execute_blender_code correctly', () => {
      const event = createMockBlenderEvent('execute_blender_code', { code: 'bpy.ops.mesh.primitive_uv_sphere_add()' });
      const rule = blenderRules.find((r) => r.match(event))!;
      const action = rule.interpret(event);
      expect(action.actionType).toBe('create');
      expect(action.riskLevel).toBe('write');
      expect(action.serverFamily).toBe('blender');
    });
  });

  describe('Blender Terms', () => {
    it('should have 20+ terms', () => {
      expect(blenderTerms.length).toBeGreaterThanOrEqual(20);
    });

    it('should lookup terms correctly', () => {
      const mesh = lookupBlenderTerm('mesh');
      expect(mesh).toBeDefined();
      expect(mesh!.l1_concept).toContain('网格');
      expect(mesh!.l4_principle).toBeTruthy();
    });

    it('should search terms', () => {
      const results = searchBlenderTerms('材质');
      expect(results.length).toBeGreaterThan(0);
    });

    it('all terms have L1-L4', () => {
      for (const term of blenderTerms) {
        expect(term.l1_concept).toBeTruthy();
        expect(term.l2_usage).toBeTruthy();
        expect(term.l3_parameters).toBeTruthy();
        expect(term.l4_principle).toBeTruthy();
      }
    });
  });

  describe('Blender Tools List', () => {
    it('should list all Blender MCP tools', () => {
      expect(BLENDER_TOOLS.length).toBeGreaterThanOrEqual(20);
      expect(BLENDER_TOOLS).toContain('execute_blender_code');
      expect(BLENDER_TOOLS).toContain('get_scene_info');
    });
  });
});
