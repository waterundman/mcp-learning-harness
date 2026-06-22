export type RiskLevel = 'read' | 'write' | 'destructive' | 'credentialed';

export const RISK_CLASSES: Record<RiskLevel, { badge: string; dot: string }> = {
  read:         { badge: 'bg-[var(--risk-read)]/10 text-[var(--risk-read)]',              dot: 'bg-[var(--risk-read)]' },
  write:        { badge: 'bg-[var(--risk-write)]/10 text-[var(--risk-write)]',            dot: 'bg-[var(--risk-write)]' },
  destructive:  { badge: 'bg-[var(--risk-destructive)]/10 text-[var(--risk-destructive)]', dot: 'bg-[var(--risk-destructive)]' },
  credentialed: { badge: 'bg-[var(--risk-credentialed)]/10 text-[var(--risk-credentialed)]', dot: 'bg-[var(--risk-credentialed)]' },
};
