export function relTime(ms?: number | string | null): string {
  const value = typeof ms === 'string' ? Number(ms) : ms;
  if (!value || Number.isNaN(value)) return '';
  const diff = Date.now() - value;
  const future = diff < 0;
  const abs = Math.abs(diff);
  let out: string;
  if (abs < 45_000) out = 'just now';
  else if (abs < 3_600_000) out = `${Math.round(abs / 60_000)}m`;
  else if (abs < 86_400_000) out = `${Math.round(abs / 3_600_000)}h`;
  else out = `${Math.round(abs / 86_400_000)}d`;
  if (out === 'just now') return out;
  return future ? `in ${out}` : `${out} ago`;
}

export function duration(ms?: number | null): string {
  if (!ms || ms <= 0) return '';
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`;
  if (ms < 86_400_000) return `${(ms / 3_600_000).toFixed(1)}h`;
  return `${(ms / 86_400_000).toFixed(1)}d`;
}

export function shortId(id: string, width = 12): string {
  return id.length > width ? `${id.slice(0, width)}…` : id;
}

/**
 * A served notice sentence is at most 500 characters; a longer one is
 * cut and marked as cut. The mark is the ellipsis, never extra words.
 */
export function cutNotice(notice: string): string {
  return notice.length > 500 ? `${notice.slice(0, 500)}…` : notice;
}

export function prettyJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
