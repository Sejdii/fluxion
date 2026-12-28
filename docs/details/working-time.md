# Working time

[← Back to README](../../README.md)

By default, review times count every hour of the clock. Pass any of `--work-days`, `--work-hours`, `--timezone` or `--holidays` to measure `reviewWaitingTime` and `totalReviewTime` in working time instead.

Missing flags default to Monday–Friday, `09:00-17:00` and this machine's time zone.

```bash
fluxion pr reviewWaitingTime median monthly --work-days mon-fri --work-hours 07:00-18:00 --timezone Europe/Warsaw
```

## How it counts

- Only working hours on working days count. Ready at 18:00 Monday and first comment at 08:00 Tuesday, with hours 07:00–18:00, is 1 hour.
- An activity outside working time counts as happening at the end of the last working hours before it. A PR that becomes ready outside working time starts counting at the next start of working hours.
- A duration with no working time is `0` and stays in the statistics.
- Hours are read in local wall-clock time, so a daylight-saving day can be an hour shorter or longer.
- Size, comments, reviewers and PRs merged are not measured differently.

## Holidays

`--holidays 2026-12-24,2027-05-02` lists your own days off. They are whole calendar dates in the schedule's time zone, written `YYYY-MM-DD`, and do not repeat yearly.

A holiday counts as non-working everywhere a weekend day does: review durations (including merged within a day), the `daily` period, the daily rate and both heatmaps. The calendar heatmap draws a holiday on a working weekday as a marked cell labelled "Holiday".

In the dashboard, add and remove them in the Settings panel under **Holidays** while **Measure in working time** is on, then press **Apply**. The browser remembers them with the rest of the schedule.

The dashboard HTTP API takes the same list as the `holidays` parameter. `workSchedule=off` switches holidays off too.

## Time zone and calendar dates

- The time zone also sets the [calendar dates](cli.md#range-and-dates), so a merge on Monday just after local midnight counts on Monday. Turning working time on can therefore move PRs between periods.
- Passing only `--work-days` or `--work-hours` selects this machine's time zone.
- Timestamps shown by `explain` and the dashboard's "fetched at" time stay in UTC.

## The `daily` period

- The `daily` period (on metrics and the dashboard) has no days for non-working days.
- A PR merged on a non-working day counts on the closest working day before it, or on the first working day of the range when there is none before it. The weekday is that of the calendar date of the merge.
- A `daily` range with no working day is a usage error. Other periods are unchanged.

## Output

- The table starts with a `working time:` line, and `--json` includes `workSchedule`, only when a schedule is set.
- Invalid input (hours that do not start before they end, an unknown time zone, an empty day list, a malformed time or holiday date) is a usage error (exit `1`).

## Other commands

- `fluxion pr explain <number>` takes the same four flags (same defaults and validation). It then labels the first-response wait and the review-time values `(working time)`, adds a `working time:` line, and still shows the raw timestamps. `--json` includes `workSchedule` and `firstResponseWorkingHours` only when a schedule is set.
- `fluxion` (the dashboard) takes the same four flags, checked at startup, as the schedule it starts with. See [dashboard.md](dashboard.md).
