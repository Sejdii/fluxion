import type { NotEnoughPeriods, Trend, TrendFigure, TrendLayers } from '@fluxion/insight';

type Figure = TrendFigure & TrendLayers;
type TooFewPeriods = NotEnoughPeriods & TrendLayers;

function isTooFew(overrides: Partial<Trend>): overrides is Partial<TooFewPeriods> {
  return overrides.verdict === undefined || overrides.verdict === 'notEnoughPeriods';
}

export function aTrend(overrides: Partial<Figure> & Pick<Figure, 'verdict'>): Figure;
export function aTrend(overrides?: Partial<TooFewPeriods>): Trend;
export function aTrend(overrides: Partial<Trend> = {}): Trend {
  const layers = { smoothed: [], steps: [] };
  if (isTooFew(overrides)) return { verdict: 'notEnoughPeriods', usable: 1, needed: 6, ...layers, ...overrides };
  return {
    verdict: 'rising',
    percent: 40,
    first: { periods: ['2026-01'], value: 5 },
    last: { periods: ['2026-02'], value: 7 },
    ...layers,
    ...overrides,
  };
}
