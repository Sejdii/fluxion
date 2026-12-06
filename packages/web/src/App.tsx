import type { Dashboard, DashboardProgress, LocalCacheCoverage } from '@fluxion/core';
import { useRef, useState } from 'react';
import { Controls } from './Controls.js';
import { Alert, Detail } from './Detail.js';
import { DetailSkeleton } from './Loading.js';
import { LocalCacheStrip } from './LocalCacheStrip.js';
import { inRailOrder } from './metrics.js';
import { selectionKey } from './query.js';
import { StorageDrawer } from './StorageDrawer.js';
import { Rail } from './Rail.js';
import type { DashboardActions, DashboardState } from './load-session.js';
import { TopBar } from './TopBar.js';
import { useDashboard } from './useDashboard.js';

const FALLBACK_DAY_PERIOD_MAX_MONTHS = 12;

function ErrorPane({ message, onRetry }: { message: string; onRetry(): void }) {
  return (
    <main className="stage">
      <div className="error-row">
        <Alert message={message} />
        <button className="retry" onClick={onRetry}>
          Retry
        </button>
      </div>
    </main>
  );
}

function DetailPane({
  dashboard,
  selectedId,
  loading,
  error,
  pullRequestCount,
  progress,
  onRetry,
  onCancel,
}: {
  progress: DashboardProgress | null;
  onCancel(): void;
  pullRequestCount: number | null;
  dashboard: Dashboard | null;
  selectedId: string | undefined;
  loading: boolean;
  error: string | null;
  onRetry(): void;
}) {
  if (loading) return <DetailSkeleton pullRequestCount={pullRequestCount} progress={progress} onCancel={onCancel} />;
  if (error) return <ErrorPane message={error} onRetry={onRetry} />;
  const metrics = dashboard ? inRailOrder(dashboard.metrics) : [];
  const selected = metrics.find((metric) => metric.id === selectedId) ?? metrics[0];
  if (!dashboard || !selected) return <main className="stage" />;
  return <Detail dashboard={dashboard} metric={selected} />;
}

function AppControls({ state }: { state: DashboardState & DashboardActions }) {
  const seen = useRef(false);
  if (state.dashboard || state.error) seen.current = true;
  if (!state.query || !seen.current) return null;
  const maxMonths = state.dashboard?.dayPeriodMaxMonths ?? FALLBACK_DAY_PERIOD_MAX_MONTHS;
  return (
    <Controls
      key={selectionKey(state.query)}
      options={state.options}
      applied={state.query}
      dayPeriodMaxMonths={maxMonths}
      today={new Date()}
      serverTimeZone={state.serverTimeZone}
      onApply={state.apply}
      disabled={state.loading}
    />
  );
}

function AppLocalCacheStrip({
  coverage,
  state,
}: {
  coverage: LocalCacheCoverage;
  state: DashboardState & DashboardActions;
}) {
  return (
    <LocalCacheStrip
      coverage={coverage}
      summary={state.localCache}
      saving={state.saving}
      error={state.localCacheError}
      onSave={state.saveRange}
      onAutoSave={state.turnAutoSave}
      onManage={state.openStorage}
    />
  );
}

function AppDetail({
  state,
  selectedId,
}: {
  state: DashboardState & DashboardActions;
  selectedId: string | undefined;
}) {
  return (
    <DetailPane
      dashboard={state.dashboard}
      selectedId={selectedId}
      loading={state.loading}
      error={state.error}
      pullRequestCount={state.pullRequestCount}
      progress={state.progress}
      onCancel={state.cancel}
      onRetry={state.retry}
    />
  );
}

function AppStorageDrawer({ state }: { state: DashboardState & DashboardActions }) {
  if (!state.storageOpen) return null;
  return (
    <StorageDrawer
      storage={state.storage}
      coverage={state.dashboard?.localCache ?? null}
      error={state.localCacheError}
      onClose={state.closeStorage}
      onAutoSave={state.turnAutoSave}
      onDeleteRepository={state.deleteRepository}
      onDeleteAll={state.deleteAll}
    />
  );
}

export function App() {
  const state = useDashboard();
  const [selectedId, setSelectedId] = useState<string>();
  const showing = state.loading || state.error ? null : state.dashboard;
  const metrics = showing ? inRailOrder(showing.metrics) : [];
  return (
    <div className="app">
      <TopBar dashboard={showing} controls={<AppControls state={state} />} onRefresh={state.refresh} />
      {showing?.localCache ? <AppLocalCacheStrip coverage={showing.localCache} state={state} /> : null}
      <div className="layout">
        <Rail
          metrics={metrics}
          selectedId={selectedId ?? metrics[0]?.id ?? ''}
          onSelect={setSelectedId}
          loading={state.loading}
        />
        <AppDetail state={state} selectedId={selectedId} />
      </div>
      <AppStorageDrawer state={state} />
    </div>
  );
}
