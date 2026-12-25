import type { Dashboard, DashboardMetric, LocalCacheCoverage } from '@fluxion/core';
import { useRef, useState } from 'react';
import { AgentListDrawer } from './AgentListDrawer.js';
import type { AgentControls } from './AgentPrs.js';
import { Controls } from './Controls.js';
import { Alert, Detail, type DetailFacts } from './Detail.js';
import { Chooser, GroupTabs, NoGroupAvailable, NotLoaded } from './GroupPicker.js';
import { DetailSkeleton, type LoadingFacts } from './Loading.js';
import { LocalCacheStrip } from './LocalCacheStrip.js';
import type { ChosenVariants } from './chart-variants.js';
import { railMetricsOf } from './metrics.js';
import { agentChoicesOf, selectionKey } from './query.js';
import { StorageDrawer } from './StorageDrawer.js';
import { Rail } from './Rail.js';
import { SprintPanel } from './SprintPanel.js';
import type { DashboardActions, DashboardState } from './dashboard-state.js';
import { GIT_HISTORY } from './git-history-session.js';
import { PULL_REQUESTS } from './pull-request-session.js';
import { TopBar, type TopBarFacts } from './TopBar.js';
import { useDashboard } from './useDashboard.js';
import { workingDayOf, type WorkingDay } from './working-day.js';
import { ZoomOutButton } from './ZoomOutButton.js';

const FALLBACK_DAY_PERIOD_MAX_MONTHS = 12;

function loadingFactsOf({ groups, activeGroup }: DashboardState): LoadingFacts {
  const group = groups.find(({ id }) => id === (activeGroup ?? PULL_REQUESTS));
  return { git: activeGroup === GIT_HISTORY, chartCount: group?.chartCount };
}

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

type Shown =
  (DetailFacts & TopBarFacts & Pick<Dashboard, 'dayPeriodMaxMonths'> & { metrics: DashboardMetric[] }) | null;

function shownOf(state: DashboardState): Shown {
  return state.activeGroup === GIT_HISTORY ? state.gitDashboard : state.dashboard;
}

interface Selection {
  selectedId: string | undefined;
  chosen: ChosenVariants;
  choose(metric: Pick<DashboardMetric, 'id' | 'chart'>): void;
}

function useSelection(): Selection {
  const [selectedId, setSelectedId] = useState<string>();
  const [chosen, setChosen] = useState<ChosenVariants>({});
  const choose = ({ id, chart }: Pick<DashboardMetric, 'id' | 'chart'>): void => {
    setSelectedId(id);
    if (chart) setChosen((previous) => ({ ...previous, [chart.title]: id }));
  };
  return { selectedId, chosen, choose };
}

function agentControlsOf(state: DashboardState & DashboardActions): AgentControls {
  return {
    error: state.agentModeError,
    onMode: state.chooseAgentMode,
    onManage: state.openAgents,
  };
}

interface MetricDetailProps {
  dashboard: Shown;
  selection: Selection;
  agents: AgentControls;
  onZoom: DashboardActions['zoom'];
}

function MetricDetail({ dashboard, selection, agents, onZoom }: MetricDetailProps) {
  const metrics = dashboard ? railMetricsOf(dashboard.metrics, selection.chosen) : [];
  const selected = metrics.find((metric) => metric.id === selection.selectedId) ?? metrics[0];
  if (!dashboard || !selected) return <main className="stage" />;
  const choose = (id: string): void => selection.choose({ id, chart: selected.chart });
  return <Detail dashboard={dashboard} metric={selected} onChoose={choose} agents={agents} onZoom={onZoom} />;
}

function DetailPane({ state, selection }: { state: DashboardState & DashboardActions; selection: Selection }) {
  const { loading, cancelled, error, activeGroup } = state;
  if (loading) {
    return (
      <DetailSkeleton
        pullRequestCount={state.pullRequestCount}
        facts={loadingFactsOf(state)}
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
  return (
    <MetricDetail
      dashboard={shownOf(state)}
      selection={selection}
      agents={agentControlsOf(state)}
      onZoom={state.zoom}
    />
  );
}

function AppControls({ state }: { state: DashboardState & DashboardActions }) {
  const seen = useRef(false);
  if (state.dashboard || state.error || (state.groups.length > 0 && !state.loading)) seen.current = true;
  if (!state.query || !seen.current) return null;
  const shown = shownOf(state);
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
      onManageAgents={state.openAgents}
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

function AppAgentListDrawer({ state }: { state: DashboardState & DashboardActions }) {
  if (!state.agentsOpen) return null;
  return (
    <AgentListDrawer
      entries={state.agents}
      included={agentChoicesOf(state.query ?? {}).includeAgents}
      error={state.agentsError}
      onInclude={state.chooseIncludeAgents}
      onAdd={state.addAgent}
      onRemove={state.removeAgent}
      onReset={state.resetAgents}
      onClose={state.closeAgents}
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

function railOf(state: DashboardState, chosen: ChosenVariants): { metrics: DashboardMetric[]; day: WorkingDay } {
  const showing = state.loading || state.error || state.cancelled ? null : shownOf(state);
  return {
    metrics: showing ? railMetricsOf(showing.metrics, chosen) : [],
    day: workingDayOf(showing?.workSchedule),
  };
}

function AppBody({ state }: { state: DashboardState & DashboardActions }) {
  const selection = useSelection();
  const { metrics, day } = railOf(state, selection.chosen);
  if (isChoosing(state)) return <GroupStart state={state} />;
  return (
    <div className="layout">
      <Rail
        metrics={metrics}
        selectedId={selection.selectedId ?? metrics[0]?.id ?? ''}
        onSelect={selection.choose}
        loading={state.loading}
        placeholders={loadingFactsOf(state).chartCount ?? 0}
        day={day}
      />
      <DetailPane state={state} selection={selection} />
    </div>
  );
}

function AppSprintPanel({ state }: { state: DashboardState & DashboardActions }) {
  if (state.query?.period !== 'sprint' || state.groups.length === 0) return null;
  return (
    <SprintPanel sprint={state.sprint} error={state.sprintError} disabled={state.loading} onSave={state.saveSprint} />
  );
}

export function App() {
  const state = useDashboard();
  const settled = !(state.loading || state.error || state.cancelled);
  const git = state.activeGroup === GIT_HISTORY;
  const showing = settled ? shownOf(state) : null;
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
      <AppSprintPanel state={state} />
      <AppBody state={state} />
      {state.zoomHistory.length > 0 ? <ZoomOutButton disabled={state.loading} onZoomOut={state.zoomOut} /> : null}
      <AppStorageDrawer state={state} />
      <AppAgentListDrawer state={state} />
    </div>
  );
}
