import type { SharePanel } from '../insight/share-panel.js';
import type { AgentTally } from './agent-tally.js';
import type { CalendarHeatmap } from './calendar-heatmap.js';
import type { Distribution } from './distribution.js';
import type { ReviewTimeBySize } from './review-time-by-size.js';
import type { ReviewTimeMap } from './review-time-map.js';
import type { WeeklyHeatmap } from './weekly-heatmap.js';

export type PullRequestMetricPanel =
  | { kind: 'distribution'; distribution: Distribution }
  | { kind: 'share'; share: SharePanel }
  | { kind: 'review-time-map'; map: ReviewTimeMap }
  | { kind: 'review-time-by-size'; bySize: ReviewTimeBySize }
  | { kind: 'weekly-heatmap'; heatmap: WeeklyHeatmap }
  | { kind: 'calendar-heatmap'; heatmap: CalendarHeatmap }
  | { kind: 'agent-tally'; periods: Record<string, AgentTally>; range: AgentTally };
