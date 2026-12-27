import type { WebKit } from '@fluxion/insight/web';
import { fetchJson, runJob } from './api.js';
import { Drawer } from './Drawer.js';
import { createStore } from './session-store.js';
import { Stat } from './Strip.js';
import { trendViewOf } from './trend.js';

export const KIT: WebKit = {
  createStore,
  trendView: trendViewOf,
  json: fetchJson,
  job: runJob,
  Drawer,
  Stat,
};
