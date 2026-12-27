import type { MetricInfo as AnyMetricInfo } from '@fluxion/insight';
import type { MetricOptionName } from './metric-option.js';

export type MetricInfo = AnyMetricInfo<MetricOptionName>;
