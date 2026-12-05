# Trend

[← Back to README](../../README.md)

The dashboard leads with the **trend** of each metric across the periods of the range, for example `↘ 38% faster`, `→ steady` or `~ no clear trend`. It is the dashboard's only comparison.

## How it is decided

- It compares the median of the first periods with the median of the last ones. Each end is a third of the usable periods, at most 10 days, 8 weeks, 3 months or 2 years.
- Periods in progress and low samples are left out, and so are partial periods of PRs merged.
- A difference under 10% is `steady`.
- Otherwise a Mann-Kendall test at 95% has to agree with the direction, or the trend is `no clear trend`.
- With fewer than 6 usable periods it is `not enough periods`.

## Wording and colour

- Review durations read faster or slower, PR size larger or smaller, and the counts more or fewer.
- Only review durations and PRs merged colour a trend as better or worse.

## In the API

`/api/pr` returns each metric's `trend`: `verdict` (`rising`, `falling`, `steady`, `noClearTrend` or `notEnoughPeriods`), `percent`, the `first` and `last` ends, `fit` for a clear trend, `smoothed` and `steps`. The response also names its `period`. See [dashboard.md](dashboard.md).
