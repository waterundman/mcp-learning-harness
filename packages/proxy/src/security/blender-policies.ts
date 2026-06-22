import type { RiskLevel } from '../types.js';
import type { PermissionPolicy } from './permission-gate.js';

export const BLENDER_POLICIES: PermissionPolicy[] = [
  { riskLevel: 'read', autoApprove: true, requiresConfirmation: false, blocked: false },
  { riskLevel: 'write', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'destructive', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'credentialed', autoApprove: false, requiresConfirmation: false, blocked: true },
];

export function assessBlenderCodeRisk(code: string): RiskLevel {
  const dangerousPatterns = [
    /bpy\.ops\.wm\.quit_blender/i,
    /os\.system/i,
    /subprocess/i,
    /exec\s*\(/i,
    /eval\s*\(/i,
    /__import__/i,
    /open\s*\([^)]*['"]w['"]\s*\)/i,
    /shutil\.rmtree/i,
    /os\.remove/i,
    /os\.unlink/i,
  ];

  if (dangerousPatterns.some((p) => p.test(code))) {
    return 'destructive';
  }

  const writePatterns = [
    /bpy\.ops\.\w+\.\w*(?:create|add|new|insert|extrude|delete|remove|join|separate|merge)\w*/i,
    /bpy\.data\.\w+\.new/i,
    /bpy\.data\.\w+\.remove/i,
    /bpy\.ops\.export/i,
    /bpy\.ops\.wm\.save_as_mainfile/i,
  ];

  if (writePatterns.some((p) => p.test(code))) {
    return 'write';
  }

  return 'read';
}

export function extractBpyOperation(code: string): string | null {
  const match = code.match(/bpy\.ops\.(\w+\.\w+)/);
  return match?.[1] ?? null;
}
