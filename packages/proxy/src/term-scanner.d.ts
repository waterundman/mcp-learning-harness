import type { ExecutionEvent, CanonicalAction, TermCandidate } from './types.js';
export interface TermScannerConfig {
    minConfidence?: number;
}
export declare class TermScanner {
    private explainer;
    private minConfidence;
    constructor(config?: TermScannerConfig);
    scanFromEvent(event: ExecutionEvent): TermCandidate[];
    scanFromAction(action: CanonicalAction): TermCandidate[];
}
//# sourceMappingURL=term-scanner.d.ts.map