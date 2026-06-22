import type { ExecutionEvent, CanonicalAction } from '../types.js';
export interface ActionRule {
    name: string;
    match: (event: ExecutionEvent) => boolean;
    interpret: (event: ExecutionEvent) => Omit<CanonicalAction, 'actionId' | 'eventId' | 'createdAt'>;
}
export declare const defaultRules: ActionRule[];
export declare function matchRule(event: ExecutionEvent, rules?: ActionRule[]): ActionRule | null;
//# sourceMappingURL=rules.d.ts.map