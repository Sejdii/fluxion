export const PARTIAL_LABEL = 'partial (migration)';
export const RANGE_CUT_LABEL = 'partial period';
export const NO_VALUE = '—';

export function prCount(n: number): string {
  return `${n} ${n === 1 ? 'PR' : 'PRs'}`;
}

export function countNote(n: number, lowSample: boolean | undefined): string {
  return lowSample && n > 0 ? `${prCount(n)} · low n` : prCount(n);
}

const KB = 1024;
const MB = KB * KB;
const GB = KB * MB;

export function formatBytes(bytes: number): string {
  if (bytes < MB) return `${Math.max(bytes === 0 ? 0 : 1, Math.round(bytes / KB))} KB`;
  if (bytes < GB) return `${(bytes / MB).toFixed(1)} MB`;
  return `${(bytes / GB).toFixed(2)} GB`;
}
