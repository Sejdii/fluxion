import type { ReviewTimeBySize } from '@fluxion/pull-requests';
import { useState } from 'react';
import { GroupedBars } from '@fluxion/chart';
import { PARTIAL_LABEL } from '#src/web/format.ts';
import {
  SERIES_NAMES,
  SIZE_SERIES,
  SIZE_STATISTICS,
  sizeGroupsOf,
  type SizeStatistic,
} from '#src/web/review-time-by-size.ts';
import type { WorkingDay } from '@fluxion/insight/web';

interface SwitchProps {
  statistic: SizeStatistic;
  onStatistic(statistic: SizeStatistic): void;
}

function StatisticSwitch({ statistic, onStatistic }: SwitchProps) {
  return (
    <div className="seg" role="group" aria-label="Statistic">
      {SIZE_STATISTICS.map((option) => (
        <button key={option} type="button" aria-pressed={option === statistic} onClick={() => onStatistic(option)}>
          {option}
        </button>
      ))}
    </div>
  );
}

export function ReviewTimeBySizeFigure({ bySize, day }: { bySize: ReviewTimeBySize; day: WorkingDay }) {
  const [statistic, setStatistic] = useState<SizeStatistic>('median');
  return (
    <figure className="distribution review-time-by-size" aria-label="Review time by size">
      <figcaption className="distribution-head">
        <div>
          <h2>Review time by size</h2>
          <p className="muted">
            Merged PRs of the whole range by lines changed. A bin with low n is faded, and has no p90.
          </p>
        </div>
        {bySize.partial ? <span className="distribution-note">{PARTIAL_LABEL}</span> : null}
        <StatisticSwitch statistic={statistic} onStatistic={setStatistic} />
      </figcaption>
      <GroupedBars groups={sizeGroupsOf(bySize, statistic, day)} unit="hours" dayHours={day.hours} />
      <p className="map-legend muted">
        {SIZE_SERIES.map((series) => (
          <span key={series}>
            <span className={`swatch ${series}`} /> {SERIES_NAMES[series]}
          </span>
        ))}
      </p>
    </figure>
  );
}
