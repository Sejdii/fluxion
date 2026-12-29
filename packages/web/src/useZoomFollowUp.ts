import type { GroupResult } from '@fluxion/insight';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { DashboardActions, DashboardState } from '#src/dashboard-state.ts';
import type { Landing } from '#src/landing.ts';
import type { Period, Range } from '#src/query.ts';

const PERIOD_NOUNS: Record<Period, string> = {
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
  yearly: 'year',
  sprint: 'sprint',
};

export interface ZoomFollowUp {
  chartLanding: RefObject<HTMLDivElement | null>;
  announcement: string;
  zoom(range: Range, byKeyboard: boolean): void;
  zoomOut(byKeyboard: boolean): void;
}

function announcementOf({ error, cancelled, query }: DashboardState, shown: GroupResult | null): string {
  if (error || cancelled || !query || !shown) return '';
  return `Showing ${shown.range.since} to ${shown.range.until} by ${PERIOD_NOUNS[query.period]}`;
}

function useWhenLoaded(loading: boolean, settle: (byKeyboard: boolean) => void): (byKeyboard: boolean) => void {
  const awaited = useRef<{ byKeyboard: boolean } | null>(null);
  useEffect(() => {
    if (!awaited.current || loading) return;
    const { byKeyboard } = awaited.current;
    awaited.current = null;
    settle(byKeyboard);
  });
  return (byKeyboard) => {
    awaited.current = { byKeyboard };
  };
}

export function useZoomFollowUp(
  state: DashboardState & DashboardActions,
  shown: GroupResult | null,
  landing: Landing,
): ZoomFollowUp {
  const chartLanding = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState('');
  const loaded = useWhenLoaded(state.loading, (byKeyboard) => {
    setAnnouncement(announcementOf(state, shown));
    if (byKeyboard) (chartLanding.current ?? landing.current)?.focus();
  });
  const awaitLoad = (byKeyboard: boolean): void => {
    loaded(byKeyboard);
    setAnnouncement('');
  };

  return {
    chartLanding,
    announcement,
    zoom(range, byKeyboard) {
      awaitLoad(byKeyboard);
      state.zoom(range);
    },
    zoomOut(byKeyboard) {
      awaitLoad(byKeyboard);
      state.zoomOut();
    },
  };
}
