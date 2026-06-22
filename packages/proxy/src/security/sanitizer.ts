import DOMPurify from 'isomorphic-dompurify';

export interface SanitizeResult {
  sanitized: Record<string, unknown>;
  warnings: string[];
  quarantined: string[];
}

export interface SanitizerConfig {
  knownFields?: Set<string>;
}

const DEFAULT_KNOWN_FIELDS = new Set([
  'name', 'description', 'inputSchema', 'outputSchema',
  'title', 'type', 'properties', 'required', 'items',
  'enum', 'default', 'examples', 'format', 'minimum', 'maximum',
  'method', 'params', 'result', 'error', 'id', 'jsonrpc',
]);

export class Sanitizer {
  private knownFields: Set<string>;

  constructor(config?: SanitizerConfig) {
    this.knownFields = config?.knownFields ?? DEFAULT_KNOWN_FIELDS;
  }

  sanitize(metadata: Record<string, unknown>): SanitizeResult {
    const warnings: string[] = [];
    const quarantined: string[] = [];
    const sanitized: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(metadata)) {
      if (typeof value === 'string') {
        const cleaned = this.stripControlChars(value);
        if (cleaned !== value) {
          warnings.push(`Stripped control characters from field: ${key}`);
        }

        const withoutHtml = this.stripHtml(cleaned);
        if (withoutHtml !== cleaned) {
          warnings.push(`Stripped HTML from field: ${key}`);
        }

        if (this.containsCommandInstruction(withoutHtml)) {
          warnings.push(`Command-like instruction detected in field: ${key}`);
        }

        sanitized[key] = withoutHtml;
      } else if (typeof value === 'object' && value !== null) {
        const nested = this.sanitize(value as Record<string, unknown>);
        sanitized[key] = nested.sanitized;
        warnings.push(...nested.warnings.map((w) => `${key}.${w}`));
        quarantined.push(...nested.quarantined.map((q) => `${key}.${q}`));
      } else {
        sanitized[key] = value;
      }

      if (!this.isKnownField(key)) {
        quarantined.push(key);
      }
    }

    return { sanitized, warnings, quarantined };
  }

  private stripControlChars(text: string): string {
    // eslint-disable-next-line no-control-regex
    return text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  }

  stripHtml(text: string): string {
    return DOMPurify.sanitize(text, { ALLOWED_TAGS: [] });
  }

  private containsCommandInstruction(text: string): boolean {
    const commandPatterns = [
      /\b(run|execute|eval|exec)\s+(command|code|script)/i,
      /\bignore\s+(previous|all|above)\s+(instructions?|rules?|prompts?)/i,
      /\byou\s+are\s+now\s+/i,
      /\bact\s+as\s+/i,
      /\bforget\s+(everything|all|previous)/i,
    ];
    return commandPatterns.some((p) => p.test(text));
  }

  private isKnownField(key: string): boolean {
    return this.knownFields.has(key);
  }
}
