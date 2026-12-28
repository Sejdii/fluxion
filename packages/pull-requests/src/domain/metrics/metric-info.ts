import type { MetricInfo as AnyMetricInfo } from '@fluxion/insight';
import type { MetricOptionName } from '#src/domain/metrics/metric-option.ts';

export type MetricInfo = AnyMetricInfo<MetricOptionName>;
