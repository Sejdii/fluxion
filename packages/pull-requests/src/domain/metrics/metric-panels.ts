import type { SharePanel } from '@fluxion/insight';
import type { AgentTally } from '#src/domain/metrics/agent-tally.ts';
import type { CalendarHeatmap } from '#src/domain/metrics/calendar-heatmap.ts';
import type { Distribution } from '#src/domain/metrics/distribution.ts';
import type { ReviewTimeBySize } from '#src/domain/metrics/review-time-by-size.ts';
import type { ReviewTimeMap } from '#src/domain/metrics/review-time-map.ts';
import type { WeekdayBreakdown } from '#src/domain/metrics/weekday-breakdown.ts';
import type { WeeklyHeatmap } from '#src/domain/metrics/weekly-heatmap.ts';

export type PullRequestMetricPanel =
  | { kind: 'distribution'; distribution: Distribution }
  | { kind: 'share'; share: SharePanel }
  | { kind: 'review-time-map'; map: ReviewTimeMap }
  | { kind: 'review-time-by-size'; bySize: ReviewTimeBySize }
  | { kind: 'weekday-breakdown'; breakdown: WeekdayBreakdown }
  | { kind: 'weekly-heatmap'; heatmap: WeeklyHeatmap }
  | { kind: 'calendar-heatmap'; heatmap: CalendarHeatmap }
  | { kind: 'agent-tally'; periods: Record<string, AgentTally>; range: AgentTally };
