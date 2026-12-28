import type { GroupMetric as DashboardMetric, GroupAvailability, GroupResult } from '@fluxion/insight';
import type { ProductWeb } from '@fluxion/insight/web';
import { useRef, useState } from 'react';
import { AgentListDrawer } from './AgentListDrawer.tsx';
import type { AgentControls } from './AgentPrs.tsx';
import { Controls } from './Controls.tsx';
import { Alert, Detail } from './Detail.tsx';
import { Chooser, GroupTabs, NoGroupAvailable, NotLoaded } from './GroupPicker.tsx';
import { DetailSkeleton } from './Loading.tsx';
import { PanelStrips } from './panels.tsx';
import { productOf } from './no-product.ts';
import type { ChosenVariants } from './chart-variants.ts';
import { railMetricsOf } from './metrics.ts';
import { agentChoicesOf, selectionKey } from './query.ts';
import { Rail } from './Rail.tsx';
import { SprintPanel } from './SprintPanel.tsx';
import type { DashboardActions, DashboardState } from './dashboard-state.ts';
import { TopBar } from './TopBar.tsx';
import { workingDayOf, type WorkingDay } from './working-day.ts';
import { ZoomOutButton } from './ZoomOutButton.tsx';

const FALLBACK_DAY_PERIOD_MAX_MONTHS = 12;

function activeGroupOf({ groups, activeGroup }: DashboardState): GroupAvailability | undefined {
  return groups.find(({ id }) => id === activeGroup);
}

function activeProductOf({ products, activeGroup }: DashboardState & DashboardActions): ProductWeb {
  return productOf(products, activeGroup);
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

function shownOf({ results, activeGroup }: DashboardState): GroupResult | null {
  return (activeGroup ? results[activeGroup] : null) ?? null;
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
  dashboard: GroupResult | null;
  noun: string;
  product: ProductWeb;
  selection: Selection;
  agents: AgentControls;
  onZoom: DashboardActions['zoom'];
}

function MetricDetail({ dashboard, noun, product, selection, agents, onZoom }: MetricDetailProps) {
  const metrics = dashboard ? railMetricsOf(dashboard.metrics, selection.chosen) : [];
  const selected = metrics.find((metric) => metric.id === selection.selectedId) ?? metrics[0];
  if (!dashboard || !selected) return <main className="stage" />;
  const choose = (id: string): void => selection.choose({ id, chart: selected.chart });
  return (
    <Detail
      dashboard={dashboard}
      metric={selected}
      noun={noun}
      product={product}
      onChoose={choose}
      agents={agents}
      onZoom={onZoom}
    />
  );
}

function DetailPane({ state, selection }: { state: DashboardState & DashboardActions; selection: Selection }) {
  const { loading, cancelled, error, activeGroup } = state;
  if (loading) {
    return (
      <DetailSkeleton
        loadingCount={state.loadingCount}
        messages={activeGroupOf(state)?.loadingMessages}
        progress={state.progress}
        onCancel={state.cancel}
      />
    );
  }
  if (cancelled && activeGroup) {
    const label = activeGroupOf(state)?.label ?? activeGroup;
    return <NotLoaded group={label} onLoad={() => state.openGroup(activeGroup)} />;
  }
  if (error) return <ErrorPane message={error} onRetry={state.retry} />;
  return (
    <MetricDetail
      dashboard={shownOf(state)}
      noun={activeGroupOf(state)?.noun ?? ''}
      product={activeProductOf(state)}
      selection={selection}
      agents={agentControlsOf(state)}
      onZoom={state.zoom}
    />
  );
}

function AppControls({ state }: { state: DashboardState & DashboardActions }) {
  const seen = useRef(false);
  if (Object.keys(state.results).length > 0 || state.error || (state.groups.length > 0 && !state.loading))
    seen.current = true;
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

function ProductActions({ sessions }: { sessions: DashboardActions['productSessions'] }) {
  return [...sessions].map(([group, { Action }]) => (Action ? <Action key={group} /> : null));
}

function ProductOverlays({ state }: { state: DashboardState & DashboardActions }) {
  const results = Object.values(state.results);
  return [...state.productSessions].map(([group, { Overlay }]) =>
    Overlay ? <Overlay key={group} results={results} /> : null,
  );
}

function AppAgentListDrawer({ state }: { state: DashboardState & DashboardActions }) {
  if (!state.agentsOpen) return null;
  return (
    <AgentListDrawer
      entries={state.agents}
      included={agentChoicesOf(state.query ?? {}).includeAgents}
      includeLabel={state.products.find((product) => product.includeAgentsLabel)?.includeAgentsLabel}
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

function railOf(
  state: DashboardState & DashboardActions,
  chosen: ChosenVariants,
): { metrics: DashboardMetric[]; day: WorkingDay; product: ProductWeb } {
  const product = activeProductOf(state);
  const showing = state.loading || state.error || state.cancelled ? null : shownOf(state);
  return {
    metrics: showing ? railMetricsOf(showing.metrics, chosen) : [],
    day: workingDayOf(showing?.workSchedule, product.unitDecimals),
    product,
  };
}

function AppBody({ state }: { state: DashboardState & DashboardActions }) {
  const selection = useSelection();
  const { metrics, day, product } = railOf(state, selection.chosen);
  if (isChoosing(state)) return <GroupStart state={state} />;
  return (
    <div className="layout">
      <Rail
        metrics={metrics}
        selectedId={selection.selectedId ?? metrics[0]?.id ?? ''}
        onSelect={selection.choose}
        loading={state.loading}
        placeholders={activeGroupOf(state)?.chartCount ?? 0}
        day={day}
        product={product}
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

export function AppView({ state }: { state: DashboardState & DashboardActions }) {
  const settled = !(state.loading || state.error || state.cancelled);
  const showing = settled ? shownOf(state) : null;
  return (
    <div className="app">
      <TopBar
        dashboard={showing}
        noun={activeGroupOf(state)?.noun ?? ''}
        controls={<AppControls state={state} />}
        product={activeProductOf(state)}
        actions={<ProductActions sessions={state.productSessions} />}
        onRefresh={state.refresh}
      />
      <GroupTabs groups={state.groups} activeGroup={state.activeGroup} onOpen={state.openGroup} />
      <PanelStrips panels={showing?.panels} session={state.productSessions.get(state.activeGroup ?? '')} />
      <AppSprintPanel state={state} />
      <AppBody state={state} />
      {state.zoomHistory.length > 0 ? <ZoomOutButton disabled={state.loading} onZoomOut={state.zoomOut} /> : null}
      <ProductOverlays state={state} />
      <AppAgentListDrawer state={state} />
    </div>
  );
}
