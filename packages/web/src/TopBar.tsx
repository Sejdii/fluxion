import type { Dashboard } from '@fluxion/core';

export type TopBarFacts = Pick<Dashboard, 'fetchedAt' | 'repositories' | 'range' | 'n' | 'workSchedule' | 'migration'>;
import type { ReactNode } from 'react';
import { migrationStatus } from './Migration.js';
import { describeSchedule } from './Settings.js';

const GOODHARTS_LAW_URL = 'https://lawsofsoftwareengineering.com/laws/goodharts-law/';

function repositoriesNote(repositories: string[]): string {
  return repositories.length > 1 ? `pooled from ${repositories.length} repositories` : (repositories[0] ?? '');
}

function Chips({ dashboard, noun, onRefresh }: { dashboard: TopBarFacts; noun: string; onRefresh(): void }) {
  const applied = dashboard.migration ? migrationStatus(dashboard.migration) : null;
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
      {applied ? <span className="chip">{applied}</span> : null}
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
  noun?: string;
  controls: ReactNode;
  onRefresh(): void;
  onStorage(): void;
}

export function TopBar({ dashboard, noun = 'merged PRs', controls, onRefresh, onStorage }: TopBarProps) {
  return (
    <header className="topbar">
      <span className="brand">fluxion</span>
      {dashboard ? <Chips dashboard={dashboard} noun={noun} onRefresh={onRefresh} /> : null}
      <span className="spacer" />
      {controls}
      <button type="button" className="link-button" onClick={onStorage}>
        Storage
      </button>
      <a className="goodhart" href={GOODHARTS_LAW_URL} target="_blank" rel="noopener">
        Goodhart’s law
      </a>
    </header>
  );
}
