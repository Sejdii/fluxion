import type { MetricInfo as AnyMetricInfo } from '@fluxion/insight';
import type { MetricOptionName } from './metric-option.ts';

export type MetricInfo = AnyMetricInfo<MetricOptionName>;
