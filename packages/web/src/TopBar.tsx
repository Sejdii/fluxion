import type { GroupResult } from '@fluxion/insight';

export type TopBarFacts = Pick<GroupResult, 'fetchedAt' | 'repositories' | 'range' | 'n' | 'workSchedule' | 'panels'>;
import type { ProductWeb } from '@fluxion/insight/web';
import type { ReactNode } from 'react';
import { PanelChips } from '#src/panels.tsx';
import { describeSchedule } from '#src/ScheduleSummary.tsx';

const GOODHARTS_LAW_URL = 'https://lawsofsoftwareengineering.com/laws/goodharts-law/';

function repositoriesNote(repositories: string[]): string {
  return repositories.length > 1 ? `pooled from ${repositories.length} repositories` : (repositories[0] ?? '');
}

interface ChipsProps {
  dashboard: TopBarFacts;
  noun: string;
  product: ProductWeb;
  onRefresh(): void;
}

function Chips({ dashboard, noun, product, onRefresh }: ChipsProps) {
  const fetched = new Date(dashboard.fetchedAt).toLocaleTimeString('en-GB', { timeZone: 'UTC' });
  return (
    <>
      <span className="chip">{repositoriesNote(dashboard.repositories)}</span>
      <span className="chip num">
        {dashboard.range.since} to {dashboard.range.until}
      </span>
      <span className="chip num">
        {dashboard.n.toLocaleString('en-US')} {noun}
      </span>
      {dashboard.workSchedule ? (
        <span className="chip">working time: {describeSchedule(dashboard.workSchedule)}</span>
      ) : null}
      <PanelChips panels={dashboard.panels} product={product} />
      <span className="chip chip-quiet num">
        fetched {fetched} UTC
        <button type="button" className="link-button" onClick={onRefresh}>
          Refresh
        </button>
      </span>
    </>
  );
}

interface TopBarProps {
  dashboard: TopBarFacts | null;
  noun: string;
  controls: ReactNode;
  product: ProductWeb;
  actions?: ReactNode;
  onRefresh(): void;
}

export function TopBar({ dashboard, noun, controls, product, actions, onRefresh }: TopBarProps) {
  return (
    <header className="topbar">
      <span className="brand">fluxion</span>
      {dashboard ? <Chips dashboard={dashboard} noun={noun} product={product} onRefresh={onRefresh} /> : null}
      <span className="spacer" />
      {controls}
      {actions}
      <a className="goodhart" href={GOODHARTS_LAW_URL} target="_blank" rel="noopener">
        Goodhart’s law
      </a>
    </header>
  );
}
