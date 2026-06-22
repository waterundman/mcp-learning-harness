import type { ExecutionEvent, CanonicalAction, TermCandidate } from './types.js';
import { TermExplainer } from './term-scanner/explainer.js';

export interface TermScannerConfig {
  minConfidence?: number;
}

export class TermScanner {
  private explainer: TermExplainer;
  private minConfidence: number;

  constructor(config: TermScannerConfig = {}) {
    this.explainer = new TermExplainer();
    this.minConfidence = config.minConfidence ?? 0.5;
  }

  scanFromEvent(event: ExecutionEvent): TermCandidate[] {
    const terms: TermCandidate[] = [];
    const seen = new Set<string>();

    const toolName = event.normalized.toolName as string;
    if (toolName) {
      const parts = toolName.split(/[/_-]/);
      for (const part of parts) {
        if (part.length > 2 && !seen.has(part)) {
          const candidate = this.explainer.explain(part, { toolName });
          if (candidate && candidate.confidence >= this.minConfidence) {
            terms.push(candidate);
            seen.add(part);
          }
        }
      }
    }

    const args = event.normalized.arguments as Record<string, unknown> ?? {};
    for (const key of Object.keys(args)) {
      if (!seen.has(key)) {
        const candidate = this.explainer.explain(key, { toolName, parameterName: key });
        if (candidate && candidate.confidence >= this.minConfidence) {
          terms.push(candidate);
          seen.add(key);
        }
      }
    }

    return terms;
  }

  scanFromAction(action: CanonicalAction): TermCandidate[] {
    const terms: TermCandidate[] = [];
    const seen = new Set<string>();

    for (const obj of action.objects) {
      const parts = obj.split(/[/.\\]/);
      for (const part of parts) {
        if (part.length > 2 && !seen.has(part)) {
          const candidate = this.explainer.explain(part);
          if (candidate && candidate.confidence >= this.minConfidence) {
            terms.push(candidate);
            seen.add(part);
          }
        }
      }
    }

    for (const key of Object.keys(action.parameters)) {
      if (!seen.has(key)) {
        const candidate = this.explainer.explain(key);
        if (candidate && candidate.confidence >= this.minConfidence) {
          terms.push(candidate);
          seen.add(key);
        }
      }
    }

    return terms;
  }
}
