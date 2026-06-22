import { z } from 'zod';

const McpEventSchema = z.object({
  type: z.string().min(1),
  payload: z.unknown(),
  timestamp: z.number().optional(),
  source: z.string().optional(),
});

const ActionSchema = z.object({
  action: z.string().min(1),
  params: z.record(z.string(), z.unknown()).optional(),
  target: z.string().optional(),
});

const TermsSchema = z.object({
  terms: z.array(z.string()),
  category: z.string().optional(),
});

export const eventSchemas = {
  'mcp-event': McpEventSchema,
  action: ActionSchema,
  terms: TermsSchema,
} as const;

export type EventName = keyof typeof eventSchemas;

export function validateEventData(
  eventName: string,
  data: unknown
): { success: true; data: unknown } | { success: false; error: string } {
  const schema = eventSchemas[eventName as EventName];

  if (!schema) {
    return { success: false, error: `Unknown event: ${eventName}` };
  }

  const result = schema.safeParse(data);

  if (result.success) {
    return { success: true, data: result.data };
  }

  const issues = result.error.issues
    .map((i) => `${i.path.join('.')}: ${i.message}`)
    .join('; ');

  return { success: false, error: `Validation failed: ${issues}` };
}
