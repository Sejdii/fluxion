# Working time

[← Back to README](../../README.md)

By default, review times count every hour of the clock. Pass any of `--work-days`, `--work-hours`, `--timezone`, `--holiday-country` or `--holidays` to measure `reviewWaitingTime` and `totalReviewTime` in working time instead. To count the time outside work, see [outside hours](#outside-hours).

Missing flags default to Monday–Friday, `09:00-17:00` and this machine's time zone.

```bash
fluxion pr reviewWaitingTime median monthly --work-days mon-fri --work-hours 07:00-18:00 --timezone Europe/Warsaw
```

In the dashboard, the work schedule, holidays included, has a [dialog of its own](#dashboard-dialog). It applies to the whole dashboard, and the browser remembers it.

## How it counts

- Only working hours on working days count. Ready at 18:00 Monday and first comment at 08:00 Tuesday, with hours 07:00–18:00, is 1 hour.
- An activity outside working time counts as happening at the end of the last working hours before it. A PR that becomes ready outside working time starts counting at the next start of working hours.
- A duration with no working time is `0` and stays in the statistics.
- Hours are read in local wall-clock time, so a daylight-saving day can be an hour shorter or longer.
- Size, comments, reviewers and PRs merged are not measured differently.

## Outside hours

For work done after a job, such as a side project, `--outside-work-hours` turns the schedule around. The other flags still say when you are **at work**, and review times count exactly what that leaves out:

- on a working day, midnight to the start of work and the end of work to midnight,
- on every other day, including holidays and your own days off, the whole day.

```bash
fluxion pr reviewWaitingTime median monthly --outside-work-hours --work-hours 08:00-16:00
```

- The flag alone applies the default schedule.
- An activity during work hours counts as happening at the end of the last counted time before it.
- One day of duration is 24 hours minus the working hours, such as 16 hours for `08:00-16:00`, including for merged within a day. A day off therefore holds more counted hours than one day.
- `metric` commands, `explain` and the dashboard command take the flag. In the dashboard you can also choose it in the [dialog](#dashboard-dialog).

Every calendar date then has counted time, so wherever Fluxion reads working days, all dates count, holidays and your own days off included:

- The `daily` period has all seven days, so a Saturday merge counts on Saturday.
- The daily rate of lines changed and commits divides by all calendar days.
- The weekday breakdown shows all seven weekdays and leaves nothing out.
- The weekly heatmap shows all seven days and 24 hours. The PRs left out, and counted apart, are those whose moment falls inside work hours on a working day.
- The calendar heatmap shows every date and marks no holidays.

## Dashboard dialog

The Settings panel shows the current schedule and opens the **Work schedule** dialog. The dialog switches the schedule on or off and sets the work days and hours, the time zone and the holidays. Nothing changes until you apply it.

Two cards choose which time is counted:

- **Count during my work hours**, for a team measuring its working time. This is the default.
- **Count outside my work hours**, for a side project done after your job. This is [outside hours](#outside-hours).

A week of 24-hour bars shades the counted time of each day and shows how many hours it is. With outside hours your job hours are hatched. The dialog also says how long one day is and what happens on days off.

With outside hours the dashboard's top bar reads `counting outside` followed by the schedule.

## HTTP API

The dashboard API takes the schedule per request in `workDays`, `workHours`, `timezone`, `holidayCountry`, `holidays` and `outsideWorkHours=true`. They replace the schedule the dashboard started with, and any one of them alone switches it on with the defaults for the rest. So a request that sends some of them without `outsideWorkHours=true` counts during work hours. `workSchedule=off` switches the schedule off. A result reports the schedule it used in `workSchedule`, with `outsideHours: true` for outside hours.

## Holidays

`--holiday-country PL` skips a country's public holidays, and a region narrows it, as in `DE-BY`. Without a region only nationwide holidays count. Only public holidays count, including substitute days; bank, school, optional and observance days do not, and neither does a holiday that starts partway through a day. An unknown country or region is a usage error. The data is bundled with Fluxion, so nothing is fetched; see the [credit](../../README.md#holiday-data). Upgrading Fluxion can correct it, so past numbers can shift slightly.

`--holidays 2026-12-24,2027-05-02` lists your own days off. Both settings can be used together. Your own dates are whole calendar dates in the schedule's time zone, written `YYYY-MM-DD`, and do not repeat yearly.

A holiday counts as non-working everywhere a weekend day does: review durations (including merged within a day), the `daily` period, the daily rate and both heatmaps. The calendar heatmap draws a holiday on a working weekday as a marked cell labelled "Holiday". With [outside hours](#outside-hours) a holiday is instead counted in full, like any other day off work.

## Time zone and calendar dates

- The time zone also sets the [calendar dates](cli.md#range-and-dates), so a merge on Monday just after local midnight counts on Monday. Turning working time on can therefore move PRs between periods.
- Passing only `--work-days` or `--work-hours` selects this machine's time zone.
- Timestamps shown by `explain` and the dashboard's "fetched at" time stay in UTC.

## The `daily` period

With [outside hours](#outside-hours) every date has a day, and none of this applies.

- The `daily` period (on metrics and the dashboard) has no days for non-working days.
- A PR merged on a non-working day counts on the closest working day before it, or on the first working day of the range when there is none before it. The weekday is that of the calendar date of the merge.
- A `daily` range with no working day is a usage error. Other periods are unchanged.

## Output

- The table starts with a `working time:` line, or `counting outside` with outside hours, and `--json` includes `workSchedule`, only when a schedule is set. With outside hours `workSchedule` has `outsideHours: true`.
- Invalid input (hours that do not start before they end, an unknown time zone, an empty day list, a malformed time or holiday date) is a usage error (exit `1`).

## Other commands

- `fluxion pr explain <number>` takes the same five flags and `--outside-work-hours` (same defaults and validation). It then labels the first-response wait and the review-time values `(working time)` or `(outside hours)`, adds the schedule line, and still shows the raw timestamps. `--json` includes `workSchedule` and `firstResponseWorkingHours` only when a schedule is set.
- `fluxion` (the dashboard) takes the same five flags and `--outside-work-hours`, checked at startup, as the schedule it starts with. See [dashboard.md](dashboard.md).
