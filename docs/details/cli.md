# Command line

[← Back to README](../../README.md)

## Grammar

```text
fluxion <family> <metric> <statistic> <period> [options]
```

Example:

```bash
fluxion pr prsMerged total monthly
```

```text
period   prsMerged  n
2026-09  0          0
2026-10  4          4
2026-11  1          1
```

`fluxion --help` and `fluxion pr --help` list the available metrics and statistics. All metrics are described in [metrics.md](metrics.md).

## Periods

| Period    | Meaning                                                                                 |
| --------- | --------------------------------------------------------------------------------------- |
| `daily`   | One row per day. With a [work schedule](working-time.md), non-working days have no row. |
| `weekly`  | ISO weeks: they start on Monday and are labelled by that Monday.                        |
| `monthly` | One row per month.                                                                      |
| `yearly`  | One row per year.                                                                       |
| `overall` | A single value over the whole range.                                                    |

## Options

| Option                 | Meaning                                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `--since <date>`       | First merge date, `YYYY-MM-DD` (default depends on the period, see below)                                                                 |
| `--until <date>`       | Last merge date, `YYYY-MM-DD` (default: today)                                                                                            |
| `--json`               | Print JSON with the same rows as the table (never selected automatically, even when piped)                                                |
| `--repos <paths...>`   | Repositories to use, as relative paths (see [Repository selection](#repository-selection))                                                |
| `--work-days <days>`   | Measure review times in working time on these days: a range (`mon-fri`) or a list (`mon,wed,fri`). See [working-time.md](working-time.md) |
| `--work-hours <hours>` | Working hours as `HH:MM-HH:MM`                                                                                                            |
| `--timezone <zone>`    | IANA time zone the working hours and the calendar dates are read in, e.g. `Europe/Warsaw`                                                 |
| `--migration <path>`   | File that declares [migrated repositories](migration.md) (default: `migration.yaml` in the current folder, if present)                    |

## Range and dates

- Default range, ending at `--until`: `daily` 30 days, `weekly` 90 days, `monthly` the last 12 months, `yearly` the last 4 years (both counting the current one), `overall` everything.
- Pull requests are counted by the calendar date of their merge: the date in the time zone of the [work schedule](working-time.md), or in UTC without one. `--since`, `--until`, periods and today are all such dates. Both bounds are inclusive.
- Periods without merged PRs still appear, with `n` = 0 (and `-` instead of a value for median and p90).
- The unfinished period is marked `(in progress)` in the table and `"inProgress": true` in JSON.
- GitHub search returns at most 1000 pull requests per query. For larger ranges, narrow `--since` and `--until`.

## Repository selection

- Inside a git repository, that repository is used.
- In a plain folder, Fluxion scans downward for repositories. It stops at the first `.git` and skips hidden folders and `node_modules`.
- `--repos a,b` (or a repeated flag) takes paths relative to the current folder instead.
- Several repositories are pooled: their merged PRs are combined before statistics. So a median is over all PRs, not an average of per-repository medians. If one repository fails, the command fails (exit `2`) and names it on stderr.

## GitHub hosts

- A remote counts as GitHub when `gh` is logged in to its host (`gh auth status`). `origin` is used if it is one, otherwise the first other remote that is.
- The remote must name the real hostname, not an SSH alias. `GH_HOST` does not change which host is called.
- For GitHub Enterprise, log in with `gh auth login --hostname <host>`.
- All current repositories of one query must be on the same host. Otherwise the command fails (exit `1`) and lists them by host, so narrow with `--repos`. The [dashboard](dashboard.md) still starts, groups the repositories by host and selects the host with the most of them.

## Output and exit codes

Results go to stdout and errors to stderr.

| Exit code | Meaning                                                                                  |
| --------- | ---------------------------------------------------------------------------------------- |
| `0`       | Success                                                                                  |
| `1`       | Usage mistake                                                                            |
| `2`       | Data problem: `gh` missing or not logged in, no git repositories found, no GitHub remote |
