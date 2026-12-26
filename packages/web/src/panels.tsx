import type {
  DamagedEntriesPanel,
  LocalCachePanel,
  LocalCacheSummary,
  MigrationPanel,
  NoticePanel,
  Panel,
} from '@fluxion/core';
import { Fragment, type ReactNode } from 'react';
import { DamagedEntriesNotice } from './DamagedEntries.js';
import { LocalCacheStrip } from './LocalCacheStrip.js';
import { MigrationNotice, migrationStatus } from './Migration.js';

export interface LocalCacheControls {
  summary: LocalCacheSummary | null;
  saving: boolean;
  error: string | null;
  onSave(): void;
  onAutoSave(on: boolean): void;
}

type DrawnPanel = NoticePanel | DamagedEntriesPanel | MigrationPanel | LocalCachePanel;

type Kind = DrawnPanel['kind'];

type PanelOf<K extends Kind> = Extract<DrawnPanel, { kind: K }>;

interface Drawer<P extends Panel> {
  chip?(panel: P): ReactNode;
  strip?(panel: P, controls: LocalCacheControls): ReactNode;
  body?(panel: P): ReactNode;
}

const DRAWERS: { [K in Kind]: Drawer<PanelOf<K>> } = {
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
  return Object.hasOwn(DRAWERS, panel.kind) ? (DRAWERS[panel.kind as Kind] as Drawer<Panel>) : {};
}

export function panelOfKind<K extends Kind>(panels: readonly Panel[] | undefined, kind: K): PanelOf<K> | undefined {
  return panels?.find((panel): panel is PanelOf<K> => panel.kind === kind);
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
