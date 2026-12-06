import type { LocalCacheCoverage, LocalCacheSummary } from '@fluxion/core';
import { formatBytes } from './format.js';

interface CoverageView {
  cells: { month: string; filled: boolean }[];
  cached: number;
  needed: number;
}

function coverageViewOf({ months, repositories }: LocalCacheCoverage): CoverageView {
  const isFilled = (month: string) =>
    repositories.every((repository) => !repository.months.includes(month) || repository.cached.includes(month));
  return {
    cells: months.map((month) => ({ month, filled: isFilled(month) })),
    cached: repositories.reduce((sum, repository) => sum + repository.cached.length, 0),
    needed: repositories.reduce((sum, repository) => sum + repository.months.length, 0),
  };
}

function messageOf(view: CoverageView, inProgress: string | null): { headline: string; detail: string } {
  if (view.needed === 0)
    return { headline: 'Everything came from GitHub', detail: '· the month in progress is never saved' };
  if (view.cached === view.needed)
    return {
      headline: 'Loaded from local cache',
      detail: inProgress ? `· only ${inProgress} came from GitHub` : '',
    };
  if (view.cached === 0)
    return { headline: 'Everything came from GitHub', detail: '· save this range to open it instantly next time' };
  return {
    headline: `${view.cached}/${view.needed}`,
    detail: 'ended months from local cache, the rest from GitHub',
  };
}

function Message({ view, inProgress }: { view: CoverageView; inProgress: string | null }) {
  const { headline, detail } = messageOf(view, inProgress);
  return (
    <span>
      <strong className="num">{headline}</strong>
      {detail ? <span className="muted"> {detail}</span> : null}
    </span>
  );
}

function Meter({ view, inProgress }: { view: CoverageView; inProgress: string | null }) {
  return (
    <span className="cache-meter" aria-hidden="true">
      {view.cells.map(({ month, filled }) => (
        <span
          key={month}
          className={filled ? 'cache-cell cache-cell-filled' : 'cache-cell'}
          title={`${month}: ${filled ? 'in the local cache' : 'from GitHub'}`}
        />
      ))}
      {inProgress ? (
        <span className="cache-cell cache-cell-in-progress" title={`${inProgress}: in progress, always from GitHub`} />
      ) : null}
    </span>
  );
}

function AutoSaveSwitch({ on, onChange }: { on: boolean; onChange(on: boolean): void }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={on} onChange={(event) => onChange(event.target.checked)} />
      <span className="switch-track" aria-hidden="true" />
      <span>Auto-save</span>
    </label>
  );
}

function Storage({
  summary,
  onAutoSave,
  onManage,
}: {
  summary: LocalCacheSummary;
  onAutoSave(on: boolean): void;
  onManage(): void;
}) {
  return (
    <>
      <AutoSaveSwitch on={summary.autoSave} onChange={onAutoSave} />
      <button type="button" className="link-button num" onClick={onManage}>
        {formatBytes(summary.bytes)} on disk · Manage…
      </button>
    </>
  );
}

interface LocalCacheStripProps {
  coverage: LocalCacheCoverage;
  summary: LocalCacheSummary | null;
  saving: boolean;
  error: string | null;
  onSave(): void;
  onAutoSave(on: boolean): void;
  onManage(): void;
}

export function LocalCacheStrip({
  coverage,
  summary,
  saving,
  error,
  onSave,
  onAutoSave,
  onManage,
}: LocalCacheStripProps) {
  const view = coverageViewOf(coverage);
  const canSave = view.needed > 0 && view.cached < view.needed;
  return (
    <div className="cache-strip" role="status" aria-label="Local cache">
      <Meter view={view} inProgress={coverage.inProgress} />
      <Message view={view} inProgress={coverage.inProgress} />
      {error ? <span className="cache-error">{error}</span> : null}
      <span className="spacer" />
      {canSave ? (
        <button type="button" className="primary" onClick={onSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save this range'}
        </button>
      ) : null}
      {summary ? <Storage summary={summary} onAutoSave={onAutoSave} onManage={onManage} /> : null}
    </div>
  );
}
