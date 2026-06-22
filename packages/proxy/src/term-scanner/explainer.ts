import type { TermCandidate } from '../types.js';
import { lookupTerm } from './dictionary.js';
import { randomUUID } from 'node:crypto';

export class TermExplainer {
  explain(surface: string, context?: { toolName?: string; parameterName?: string }): TermCandidate | null {
    const definition = lookupTerm(surface);
    if (!definition) return null;

    return {
      termId: randomUUID(),
      surface,
      normalized: definition.term,
      domain: definition.domain,
      evidence: this.buildEvidence(context),
      layeredExplanation: {
        l1_concept: definition.l1_concept,
        l2_usage: definition.l2_usage,
        l3_parameters: definition.l3_parameters,
        l4_principle: definition.l4_principle,
      },
      confidence: 0.85,
    };
  }

  private buildEvidence(context?: { toolName?: string; parameterName?: string }): string[] {
    const evidence: string[] = [];
    if (context?.toolName) evidence.push(`tool: ${context.toolName}`);
    if (context?.parameterName) evidence.push(`parameter: ${context.parameterName}`);
    return evidence;
  }
}
