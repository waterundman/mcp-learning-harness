import type { TermCandidate } from '../types.js';
export declare class TermExplainer {
    explain(surface: string, context?: {
        toolName?: string;
        parameterName?: string;
    }): TermCandidate | null;
    private buildEvidence;
}
//# sourceMappingURL=explainer.d.ts.map