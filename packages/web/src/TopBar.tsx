import type { Dashboard } from '@fluxion/core';

export type TopBarFacts = Pick<Dashboard, 'fetchedAt' | 'repositories' | 'range' | 'n' | 'workSchedule' | 'migration'>;
import type { ReactNode } from 'react';
import { migrationStatus } from './Migration.js';
import { describeSchedule } from './Settings.js';

const GOODHARTS_LAW_URL = 'https://lawsofsoftwareengineering.com/laws/goodharts-law/';

function repositoriesNote(repositories: string[]): string {
  return repositories.length > 1 ? `pooled from ${repositories.length} repositories` : (repositories[0] ?? '');
}

interface ZoomOut {
  run(): void;
  disabled: boolean;
}

function ZoomOutButton({ run, disabled }: ZoomOut) {
  return (
    <button type="button" className="chip zoom-out" disabled={disabled} onClick={run}>
      Zoom out
    </button>
  );
}

interface ChipsProps {
  dashboard: TopBarFacts;
  noun: string;
  onRefresh(): void;
  afterRange: ReactNode;
}

function Chips({ dashboard, noun, onRefresh, afterRange }: ChipsProps) {
  const applied = dashboard.migration ? migrationStatus(dashboard.migration) : null;
  const fetched = new Date(dashboard.fetchedAt).toLocaleTimeString('en-GB', { timeZone: 'UTC' });
  return (
    <>
      <span className="chip">{repositoriesNote(dashboard.repositories)}</span>
      <span className="chip num">
        {dashboard.range.since} to {dashboard.range.until}
      </span>
      {afterRange}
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
  zoomOut?: ZoomOut | null;
}

export function TopBar({ dashboard, noun = 'merged PRs', controls, onRefresh, onStorage, zoomOut }: TopBarProps) {
  const zoomButton = zoomOut ? <ZoomOutButton {...zoomOut} /> : null;
  return (
    <header className="topbar">
      <span className="brand">fluxion</span>
      {dashboard ? (
        <Chips dashboard={dashboard} noun={noun} onRefresh={onRefresh} afterRange={zoomButton} />
      ) : (
        zoomButton
      )}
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
