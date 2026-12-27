import type { LocalCacheSummary } from '@fluxion/pull-requests';
import type { Panel } from '@fluxion/insight';
import { Fragment, type ReactNode } from 'react';
import { DamagedEntriesNotice } from './DamagedEntries.tsx';
import { LocalCacheStrip } from './LocalCacheStrip.tsx';
import { MigrationNotice, migrationStatus } from './Migration.tsx';
import type { PanelOf, ResultKind } from './panel-of-kind.ts';

export interface LocalCacheControls {
  summary: LocalCacheSummary | null;
  saving: boolean;
  error: string | null;
  onSave(): void;
  onAutoSave(on: boolean): void;
}

interface Drawer<P extends Panel> {
  chip?(panel: P): ReactNode;
  strip?(panel: P, controls: LocalCacheControls): ReactNode;
  body?(panel: P): ReactNode;
}

const DRAWERS: { [K in ResultKind]: Drawer<PanelOf<K>> } = {
  notice: {
    body: ({ tone, text }) => (
      <div className={`notice notice-${tone}`} role="note">
        <p>{text}</p>
      </div>
    ),
  },
  'damaged-entries': { body: ({ damaged }) => <DamagedEntriesNotice damaged={damaged} /> },
  migration: {
    chip: ({ migration }) => {
      const applied = migrationStatus(migration);
      return applied ? <span className="chip">{applied}</span> : null;
    },
    body: ({ migration }) => <MigrationNotice migration={migration} />,
  },
  'local-cache': {
    strip: ({ coverage }, controls) => <LocalCacheStrip coverage={coverage} {...controls} />,
  },
};

function drawerOf(panel: Panel): Drawer<Panel> {
  return Object.hasOwn(DRAWERS, panel.kind) ? (DRAWERS[panel.kind as ResultKind] as Drawer<Panel>) : {};
}

interface PanelsProps {
  panels: readonly Panel[] | undefined;
}

function drawn(panels: readonly Panel[] | undefined, draw: (drawer: Drawer<Panel>, panel: Panel) => ReactNode) {
  return panels?.map((panel, index) => (
    <Fragment key={`${panel.kind}-${index}`}>{draw(drawerOf(panel), panel)}</Fragment>
  ));
}

export function PanelChips({ panels }: PanelsProps) {
  return <>{drawn(panels, (drawer, panel) => drawer.chip?.(panel))}</>;
}

export function PanelStrips({ panels, controls }: PanelsProps & { controls: LocalCacheControls }) {
  return <>{drawn(panels, (drawer, panel) => drawer.strip?.(panel, controls))}</>;
}

export function PanelBodies({ panels }: PanelsProps) {
  return <>{drawn(panels, (drawer, panel) => drawer.body?.(panel))}</>;
}
