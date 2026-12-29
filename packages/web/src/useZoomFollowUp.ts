import type { GroupResult } from '@fluxion/insight';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { DashboardActions, DashboardState } from '#src/dashboard-state.ts';
import type { Landing } from '#src/landing.ts';
import type { Range } from '#src/query.ts';
import { PERIOD_UNITS } from '#src/trend.ts';

export interface ZoomFollowUp {
  chartLanding: RefObject<HTMLDivElement | null>;
  announcement: string;
  zoom(range: Range, byKeyboard: boolean): void;
  zoomOut(byKeyboard: boolean): void;
}

function announcementOf({ error, cancelled, query }: DashboardState, shown: GroupResult | null): string {
  if (error || cancelled || !query || !shown) return '';
  return `Showing ${shown.range.since} to ${shown.range.until} by ${PERIOD_UNITS[query.period]}`;
}

interface Awaited extends Range {
  group: string | null;
  byKeyboard: boolean;
}

function isStillAwaited({ group, since, until }: Awaited, { activeGroup, query }: DashboardState): boolean {
  return group === activeGroup && since === query?.since && until === query.until;
}

function useSettled(loading: boolean, settle: (awaited: Awaited) => void): (awaited: Awaited) => void {
  const pending = useRef<Awaited | null>(null);
  useEffect(() => {
    if (!pending.current || loading) return;
    const awaited = pending.current;
    pending.current = null;
    settle(awaited);
  });
  return (awaited) => {
    pending.current = awaited;
  };
}

function useAnnouncedSettle(state: DashboardState, shown: GroupResult | null, landing: Landing) {
  const chartLanding = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState('');
  const awaitSettle = useSettled(state.loading, (awaited) => {
    if (!isStillAwaited(awaited, state)) return;
    setAnnouncement(announcementOf(state, shown));
    if (awaited.byKeyboard) (chartLanding.current ?? landing.current)?.focus();
  });
  const follow = (range: Range, byKeyboard: boolean): void => {
    awaitSettle({ ...range, byKeyboard, group: state.activeGroup });
    setAnnouncement('');
  };
  return { chartLanding, announcement, follow };
}

export function useZoomFollowUp(
  state: DashboardState & DashboardActions,
  shown: GroupResult | null,
  landing: Landing,
): ZoomFollowUp {
  const { chartLanding, announcement, follow } = useAnnouncedSettle(state, shown, landing);
  return {
    chartLanding,
    announcement,
    zoom(range, byKeyboard) {
      follow(range, byKeyboard);
      state.zoom(range);
    },
    zoomOut(byKeyboard) {
      const step = state.zoomHistory.at(-1);
      if (step) follow(step, byKeyboard);
      state.zoomOut();
    },
  };
}
