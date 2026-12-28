import { OVERALL_LABEL, UsageError } from '@fluxion/insight';
import { WEEKDAYS_STATISTIC } from '#src/domain/metrics/weekday-rates.ts';
import type { GitMetricDefinition } from '#src/domain/metrics/definitions/types.ts';

export function statisticsOf(definition: GitMetricDefinition): readonly string[] {
  const weekdays = 'weekdayBreakdown' in definition && definition.weekdayBreakdown;
  return [...definition.statistics, ...(weekdays ? [WEEKDAYS_STATISTIC] : [])];
}

export function checkStatistic(
  definition: GitMetricDefinition,
  { statistic, period }: { statistic: string; period: string },
): void {
  const allowed = statisticsOf(definition);
  if (!allowed.includes(statistic)) {
    throw new UsageError(
      `Metric "${definition.id}" does not support statistic "${statistic}". Allowed: ${allowed.join(', ')}`,
    );
  }
  if (statistic === WEEKDAYS_STATISTIC && period !== OVERALL_LABEL) {
    throw new UsageError(`Statistic "${statistic}" works only with the "${OVERALL_LABEL}" period, got "${period}"`);
  }
}
