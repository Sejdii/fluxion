import type { SharePanel } from '@fluxion/insight';
import type { AgentTally } from './agent-tally.ts';
import type { CalendarHeatmap } from './calendar-heatmap.ts';
import type { Distribution } from './distribution.ts';
import type { ReviewTimeBySize } from './review-time-by-size.ts';
import type { ReviewTimeMap } from './review-time-map.ts';
import type { WeeklyHeatmap } from './weekly-heatmap.ts';

export type PullRequestMetricPanel =
  | { kind: 'distribution'; distribution: Distribution }
  | { kind: 'share'; share: SharePanel }
  | { kind: 'review-time-map'; map: ReviewTimeMap }
  | { kind: 'review-time-by-size'; bySize: ReviewTimeBySize }
  | { kind: 'weekly-heatmap'; heatmap: WeeklyHeatmap }
  | { kind: 'calendar-heatmap'; heatmap: CalendarHeatmap }
  | { kind: 'agent-tally'; periods: Record<string, AgentTally>; range: AgentTally };
