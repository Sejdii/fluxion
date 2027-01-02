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

| Period    | Meaning                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------- |
| `daily`   | One row per day. With a [work schedule](working-time.md), non-working days have no row (except with outside hours). |
| `weekly`  | ISO weeks: they start on Monday and are labelled by that Monday.                                                    |
| `monthly` | One row per month.                                                                                                  |
| `yearly`  | One row per year.                                                                                                   |
| `overall` | A single value over the whole range.                                                                                |

## Options

| Option                     | Meaning                                                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `--since <date>`           | First merge date, `YYYY-MM-DD` (default depends on the period, see below)                                                                 |
| `--until <date>`           | Last merge date, `YYYY-MM-DD` (default: today)                                                                                            |
| `--json`                   | Print JSON with the same rows as the table (never selected automatically, even when piped)                                                |
| `--by-repository`          | Splits each value into the part of every repository. See [Repository breakdown](#repository-breakdown)                                    |
| `--repos <paths...>`       | Repositories to use, as relative paths (see [Repository selection](#repository-selection))                                                |
| `--work-days <days>`       | Measure review times in working time on these days: a range (`mon-fri`) or a list (`mon,wed,fri`). See [working-time.md](working-time.md) |
| `--work-hours <hours>`     | Working hours as `HH:MM-HH:MM`                                                                                                            |
| `--timezone <zone>`        | IANA time zone the working hours and the calendar dates are read in, e.g. `Europe/Warsaw`                                                 |
| `--holiday-country <code>` | Skips the public holidays of a country or region, e.g. `PL` or `DE-BY`. See [working-time.md](working-time.md#holidays)                   |
| `--holidays <dates>`       | Your own days off as comma-separated `YYYY-MM-DD` dates, counted as non-working days. See [working-time.md](working-time.md)              |
| `--outside-work-hours`     | Counts review times outside the work schedule, and every date then counts. See [working-time.md](working-time.md#outside-hours)           |
| `--migration <path>`       | File that declares [migrated repositories](migration.md) (default: `migration.yaml` in the current folder, if present)                    |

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

## Repository breakdown

`--by-repository` shows how much of each period's value comes from each repository:

```bash
fluxion pr prsMerged total monthly --by-repository
```

```text
period   prsMerged  acme/api  acme/web  n
2026-03  1          0         1         1
2026-04  3          1         2         3
```

- It works for `pr prsMerged` and for `git commits`, `git linesChanged` (with every `--part`) and `git totalLines`, with every period and `overall`, and with `perDay` for `commits` and `linesChanged`. Other metrics, and the `weekdays` statistic, have no breakdown, so asking for one is a usage error.
- Each row has the period, the pooled total, one column per repository in alphabetical order, then `n`. Every repository is listed, including one with nothing in the range. The table leaves out the `added`, `deleted` and `change` columns.
- Two repositories with the same name are told apart by their host, or by their path when they have no host.
- A [migrated](migration.md) repository's history counts under its current repository.
- With `--json` the rows keep their fields and add `parts`, one value per repository in the order of `breakdown.repositories`.
- A daily rate's part is the repository's total over the same days, so the parts add up to the pooled rate, apart from rounding in the table.

## Commented PRs

`fluxion pr commentedPrs share <period>` prints the percentage of merged PRs with a human comment or review, with one decimal, as `-` for a period with no merged PRs and `(low n)` below 5. It works with `explain` too.

## Merged within a day

`fluxion pr mergedWithinDay share <period>` prints the percentage of merged PRs that were merged within one day of being ready for review, in the same format as Commented PRs. It takes the work schedule flags, and `explain` does not list it. See [Merged within a day](metrics.md#merged-within-a-day).

## Agents

`fluxion pr agentPrs share <period> [--only-author]` prints the share of merged PRs that are agent PRs. See [Agent PR share](metrics.md#agent-pr-share).

`fluxion git agentCommits share <period> [--only-author]` prints the share of commits on the default branch that an agent authored or co-authored. See [Git history](metrics.md#git-history-git-family).

The agent list says which logins and commit emails are agents. It has built-in entries for common coding agents, and applies to every repository. An account on it, bot or user, is never a human reviewer, so it is also left out of review waiting and completion time, comments, reviewers, commented PRs and [review time by size](metrics.md#review-time-by-size); [`--include-agents`](metrics.md#include-agents) counts it there. A change shows up in the numbers without fetching history again.

```bash
fluxion agent list                      # every entry: built in, added or disabled
fluxion agent add our-agent             # a GitHub login or a commit email
fluxion agent remove claude             # disables a built-in entry, removes an added one
fluxion agent reset                     # back to the built-in entries
```

Only your changes are kept, in `settings.json` in `~/.fluxion` (or `FLUXION_HOME`), so built-in entries added by later versions reach you. If the stored value is invalid, every query that reads the list (review waiting time, `comments`, `reviewers`, `commentedPrs`, `prSize reviewTime`, `agentPrs` and `agentCommits`), `explain`, both dashboard groups and `fluxion agent` stop with an error naming the file; `fluxion agent reset` repairs it.

## Git history

`fluxion git linesChanged|commits total|perDay <period>` and `fluxion git revertRate|agentCommits share <period>` read local git history instead of pull requests. `revertRate` is the share of commits that are revert commits. `commits` counts the commits that landed on the default branch, and merge commits are left out of it and of the `n` of `linesChanged`. `--since` and `--until` are commit dates, `--migration` is not accepted, `--part` works only with `linesChanged` and `--only-author` only with `agentCommits`. See [Git history](metrics.md#git-history-git-family).

`fluxion git commits weekdays overall` and `fluxion git linesChanged weekdays overall` give each weekday's daily rate, total and number of days over the whole range, and work only with `overall`. For lines, `--part` picks changed (the default), added or deleted. With a work schedule only working weekdays are listed, holidays are not counted as days, and the commits, or their lines, on non-working days are left out and counted. Without one, all seven days are read in UTC. With [outside hours](working-time.md#outside-hours), all seven are listed and nothing is left out.

## Shallow clones

Git history stays available for a shallow clone. History before the oldest commit present is incomplete, so Fluxion prints one note per shallow repository on stderr, and the dashboard's Git history view shows the same text. With `--json` the notes are in `shallowNotes`.

```
note: acme/app is a shallow clone: history before 2026-03-10, its oldest commit present, is incomplete, so earlier periods are not a quiet start
```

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

## Local cache

Fluxion keeps a **local cache** of the months that have already ended, one file per repository and month, in `~/.fluxion` (or the folder in `FLUXION_HOME`). The metric commands and the dashboard read an ended month from the local cache before they ask the host, for repositories on any host. The month in progress is always fetched from the host, and Refresh fetches only that month again. See [ADR-0013](../adr/0013-ended-months-are-kept-in-a-local-cache-that-is-always-read-and-written-on-request.md).

Nothing is written to the local cache unless you save a range or turn on auto-save. Save a range by hand:

```bash
fluxion cache save --since 2026-01-01 --until 2026-11-30
```

```text
github.com/acme/app 2026-01: saved 42 merged pull requests
github.com/acme/app 2026-02: skipped, already cached (--force saves it again)
Saved 1, skipped 1
```

- `--since`, `--until`, `--repos` and `--migration` work as for the metric commands. Without `--since`, the range covers the 90 days before `--until`.
- Every month that the range touches and that has ended is saved whole. The month in progress is never saved.
- Months that are already cached are skipped. `--force` saves them again.
- A former repository with an export in `migration.yaml` is read from the export and never saved. A month that a migration reads only in part is saved for the days that it reads from each repository.

See how much the local cache holds, in total and per repository:

```bash
fluxion cache status
```

```text
Local cache: 2.4 MB, 30 months in 2 repositories
github.com/acme/app       24 months  2.1 MB
old.example.com/acme/app  6 months   312.5 KB  2 saved by an older version  former repository
```

A month saved by an older version of Fluxion is fetched again from the host the next time it is needed.

Delete the local cache, all of it or one repository at a time. Neither asks for confirmation, and neither touches migration exports:

```bash
fluxion cache clear
fluxion cache clear --repo github.com/acme/app
```

A repository that the local cache holds nothing for is a usage error (exit code 1).

Turn on **auto-save** to write the months that Fluxion fetches during normal use:

```bash
fluxion cache auto on
fluxion cache auto off
```

```text
Auto-save is on: ended months that Fluxion fetches are written to the local cache.
```

- Auto-save is off until you turn it on, because the files hold logins and commit emails from your repositories. The setting is kept in `settings.json` in `~/.fluxion` (or `FLUXION_HOME`).
- With auto-save on, the metric commands and the dashboard write every ended month that they fetch from the host. The month in progress is never written. `explain` fetches one pull request, not whole months, so it writes nothing.
- The local cache is read whether auto-save is on or off.

A cached month whose file cannot be read is **damaged**. Fluxion fetches that month from the host again and replaces the file, even with auto-save off, and tells you once. A metric command prints one warning per repository on stderr:

```
warning: 2 cached months of github.com/acme/api (2026-04, 2026-05) could not be read and were fetched again from GitHub. The files were replaced.
```

The dashboard shows the same text in a notice, which you can dismiss. A file written by an older version of Fluxion is **outdated**. It is fetched again quietly, and replaced only with auto-save on or when you save its range. `cache save` saves damaged and outdated months without `--force`.
