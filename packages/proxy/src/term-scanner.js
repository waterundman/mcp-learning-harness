import { TermExplainer } from './term-scanner/explainer.js';
export class TermScanner {
    explainer;
    minConfidence;
    constructor(config = {}) {
        this.explainer = new TermExplainer();
        this.minConfidence = config.minConfidence ?? 0.5;
    }
    scanFromEvent(event) {
        const terms = [];
        const seen = new Set();
        const toolName = event.normalized.toolName;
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
        const args = event.normalized.arguments ?? {};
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
    scanFromAction(action) {
        const terms = [];
        const seen = new Set();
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
//# sourceMappingURL=term-scanner.js.map