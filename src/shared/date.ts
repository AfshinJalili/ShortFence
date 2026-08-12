export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getNextLocalMidnight(from: Date = new Date()): Date {
  const next = new Date(from);
  next.setHours(24, 0, 0, 0);
  return next;
}

export function getNextResetIso(from: Date = new Date()): string {
  return getNextLocalMidnight(from).toISOString();
}

export function formatResetTime(iso: string, locale?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(locale, {
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  });
}

export function listRecentDateKeys(days: number, from: Date = new Date()): string[] {
  const keys: string[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() - i);
    keys.push(getLocalDateKey(d));
  }
  return keys;
}

export function isDateKeyExpired(
  dateKey: string,
  retentionDays: number,
  from: Date = new Date(),
): boolean {
  const cutoff = new Date(from);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - retentionDays);
  const cutoffKey = getLocalDateKey(cutoff);
  return dateKey < cutoffKey;
}
