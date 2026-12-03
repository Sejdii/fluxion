# PROTOTYPE: dashboard UX

Throwaway. Not production code.

**Question:** how should the dashboard look so that the trend across the periods of the range is obvious (are we merging more PRs, is review faster or slower), with a WOW effect?

## Run

Open [dashboard-trends.html](dashboard-trends.html) in a browser (`explorer.exe docs\\prototype\\dashboard-trends.html` on WSL). No server, no build.

- Click a metric, or use `↑` `↓`.
- **Show** toggles the trend layers on the chart. **Replay** runs the animation again.
- The white **prototype** pill switches the data (`?scenario=faster|slower|steady`) and shows the values behind the screen. `steady` is pure noise: nothing should be reported as a trend.
- **Week / Month** switches the period.

The data is synthetic, produced by `/api/pr` from the in-memory pull request source.

A first attempt was built around the previous range comparison, which is a minor feature, so it was set aside.

## Problems in the current dashboard

| # | Problem | Effect |
|---|---|---|
| 1 | Nothing says whether a metric is trending up or down across the periods. | The reader has to work out the point of Fluxion from the line. |
| 2 | The chart has no period labels on the x axis. | You cannot tell when something happened without hovering. |
| 3 | A change is `▲`/`▼` plus colour, with no word. | The reader has to work out whether down is good. |
| 4 | Settings fill the rail above the metrics. | The numbers compete with controls that are rarely touched. |
| 5 | Sparklines are scaled to include p90, which they do not draw. | They look flat even when the median fell by more than half. |
| 6 | The p90 band is the largest shape on the chart. | The median, the default statistic, is secondary. |
| 7 | Y axis ticks are `7.4h`, `15h`, `22h`, or `6.5` and `19.5` PRs. | Hard to read values off the chart. |
| 8 | Chart text scales with the SVG, and the layout has no narrow-screen rules. | Unusable on a phone. |

Problems 2, 5 and 7 are small fixes that are worth making whichever variant wins.

## Chosen direction: Spotlight

One large chart filling the screen, with the metrics and their verdicts beside it. Chosen over a wall of six small charts and a heat timeline, which were removed.

| Layer on the chart | Shows | Limit |
|---|---|---|
| **Start → end** | The level of the first and last periods, and the gap between them. | Ignores what happened in between. |
| **Direction arrow** | A fitted line (Theil-Sen) over the whole range. Drawn only for a clear trend. | A straight line hides a sudden jump, as in `slower`. |
| **Smoothed line** | The shape over time. | Dimmed when the arrow is shown. |
| **Quarter steps** | The level of each quarter. Off by default. | Busy with the other layers on. |

## How a trend is decided here (needs a decision)

None of this exists in Fluxion today.

- **Line:** rolling median of the period values, over 3 months or 7 weeks.
- **Figure:** median of the first 3 months (8 weeks) against the last 3 (8).
- **Left out:** the period in progress and low sample periods. With weeks, the first 8 counted weeks can span many more calendar weeks.
- **Verdict:** under 10% is "steady". Otherwise a Mann-Kendall test (95%) has to agree, or it is "no clear trend".

Without the test, noise-only data was reported as "21% more" and "21% slower". The cost: a real but noisy rise can read as "no clear trend", as monthly PRs merged does in `faster` (14 to 23). The test is not corrected for checking six metrics at once, and it treats periods as independent.

## What building it would need

- **No API change:** the per-period rows are already returned.
- **Glossary:** a term for trend and its verdicts. "Trend" is currently listed as a word to avoid for Change.
- **Not covered:** day and year periods, loading, errors, migration gaps and partial periods, working time label, several repositories, p90, comment totals, previous range change, working settings controls.

## Verdict

Spotlight, using more of the screen, keeping the animations. Open: which chart layers stay on by default.
