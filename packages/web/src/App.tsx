import type { Dashboard, DashboardMetric, LocalCacheCoverage } from '@fluxion/core';
import { useRef, useState } from 'react';
import { Controls } from './Controls.js';
import { Alert, Detail } from './Detail.js';
import { GitHistory } from './GitHistory.js';
import { Chooser, GroupTabs, NoGroupAvailable, NotLoaded } from './GroupPicker.js';
import { DetailSkeleton } from './Loading.js';
import { LocalCacheStrip } from './LocalCacheStrip.js';
import { inRailOrder } from './metrics.js';
import { selectionKey } from './query.js';
import { StorageDrawer } from './StorageDrawer.js';
import { Rail } from './Rail.js';
import { GIT_HISTORY, PULL_REQUESTS, type DashboardActions, type DashboardState } from './load-session.js';
import { TopBar } from './TopBar.js';
import { useDashboard } from './useDashboard.js';
import { workingDayOf, type WorkingDay } from './working-day.js';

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

function MetricDetail({ dashboard, selectedId }: { dashboard: Dashboard | null; selectedId: string | undefined }) {
  const metrics = dashboard ? inRailOrder(dashboard.metrics) : [];
  const selected = metrics.find((metric) => metric.id === selectedId) ?? metrics[0];
  if (!dashboard || !selected) return <main className="stage" />;
  return <Detail dashboard={dashboard} metric={selected} />;
}

function DetailPane({
  state,
  selectedId,
}: {
  state: DashboardState & DashboardActions;
  selectedId: string | undefined;
}) {
  const { loading, cancelled, error, activeGroup } = state;
  if (loading) {
    return (
      <DetailSkeleton
        pullRequestCount={state.pullRequestCount}
        git={activeGroup === GIT_HISTORY}
        progress={state.progress}
        onCancel={state.cancel}
      />
    );
  }
  if (cancelled && activeGroup) {
    const label = state.groups.find((group) => group.id === activeGroup)?.label ?? activeGroup;
    return <NotLoaded group={label} onLoad={() => state.openGroup(activeGroup)} />;
  }
  if (error) return <ErrorPane message={error} onRetry={state.retry} />;
  if (activeGroup === GIT_HISTORY)
    return state.gitDashboard ? <GitHistory git={state.gitDashboard} /> : <main className="stage" />;
  return <MetricDetail dashboard={state.dashboard} selectedId={selectedId} />;
}

function AppControls({ state }: { state: DashboardState & DashboardActions }) {
  const seen = useRef(false);
  if (state.dashboard || state.error || (state.groups.length > 0 && !state.loading)) seen.current = true;
  if (!state.query || !seen.current) return null;
  const shown = state.activeGroup === GIT_HISTORY ? state.gitDashboard : state.dashboard;
  const maxMonths = shown?.dayPeriodMaxMonths ?? FALLBACK_DAY_PERIOD_MAX_MONTHS;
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

function GroupStart({ state }: { state: DashboardState & DashboardActions }) {
  const anyAvailable = state.groups.some((group) => group.available);
  if (!anyAvailable) return <NoGroupAvailable groups={state.groups} onRetry={state.retry} />;
  return <Chooser groups={state.groups} onOpen={state.openGroup} />;
}

function isChoosing({ groups, activeGroup, loading, error }: DashboardState): boolean {
  return groups.length > 0 && activeGroup === null && !loading && !error;
}

function railOf(state: DashboardState): { metrics: DashboardMetric[]; day: WorkingDay } {
  const showing = state.loading || state.error || state.cancelled ? null : state.dashboard;
  return {
    metrics: showing ? inRailOrder(showing.metrics) : [],
    day: workingDayOf(showing?.workSchedule),
  };
}

function AppBody({ state }: { state: DashboardState & DashboardActions }) {
  const [selectedId, setSelectedId] = useState<string>();
  const { metrics, day } = railOf(state);
  if (isChoosing(state)) return <GroupStart state={state} />;
  if (state.activeGroup === GIT_HISTORY)
    return (
      <div className="layout solo">
        <DetailPane state={state} selectedId={undefined} />
      </div>
    );
  return (
    <div className="layout">
      <Rail
        metrics={metrics}
        selectedId={selectedId ?? metrics[0]?.id ?? ''}
        onSelect={setSelectedId}
        loading={state.loading}
        day={day}
      />
      <DetailPane state={state} selectedId={selectedId} />
    </div>
  );
}

export function App() {
  const state = useDashboard();
  const settled = !(state.loading || state.error || state.cancelled);
  const git = state.activeGroup === GIT_HISTORY;
  const showing = settled ? (git ? state.gitDashboard : state.dashboard) : null;
  const strip = state.activeGroup === PULL_REQUESTS && settled ? state.dashboard?.localCache : null;
  return (
    <div className="app">
      <TopBar
        dashboard={showing}
        noun={git ? 'commits' : 'merged PRs'}
        controls={<AppControls state={state} />}
        onRefresh={state.refresh}
        onStorage={state.openStorage}
      />
      <GroupTabs groups={state.groups} activeGroup={state.activeGroup} onOpen={state.openGroup} />
      {strip ? <AppLocalCacheStrip coverage={strip} state={state} /> : null}
      <AppBody state={state} />
      <AppStorageDrawer state={state} />
    </div>
  );
}
