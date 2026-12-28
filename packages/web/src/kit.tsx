import type { WebKit } from '@fluxion/insight/web';
import { fetchJson, runJob } from '#src/api.ts';
import { Drawer } from '#src/Drawer.tsx';
import { createStore } from '#src/session-store.ts';
import { Stat } from '#src/Strip.tsx';
import { trendViewOf } from '#src/trend.ts';

export const KIT: WebKit = {
  createStore,
  trendView: trendViewOf,
  json: fetchJson,
  job: runJob,
  Drawer,
  Stat,
};
