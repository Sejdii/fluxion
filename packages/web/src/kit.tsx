import type { WebKit } from '@fluxion/insight/web';
import { fetchJson, runJob } from './api.ts';
import { Drawer } from './Drawer.tsx';
import { createStore } from './session-store.ts';
import { Stat } from './Strip.tsx';
import { trendViewOf } from './trend.ts';

export const KIT: WebKit = {
  createStore,
  trendView: trendViewOf,
  json: fetchJson,
  job: runJob,
  Drawer,
  Stat,
};
