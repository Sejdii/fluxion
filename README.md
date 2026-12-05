# Fluxion

Fluxion measures whether a software team is getting faster, by showing trends in how pull requests move through review. It reads merged pull requests from GitHub through the `gh` CLI. Terms are defined in [GLOSSARY.md](GLOSSARY.md).

Status: early. Six metrics work so far: `fluxion pr prsMerged total <period>`, `fluxion pr prSize|comments|reviewers median|p90 <period>`, and `fluxion pr reviewWaitingTime|totalReviewTime median|p90 <period>` (hours; periods with fewer than 5 merged PRs flag the median as `low n` and show no p90). `fluxion pr reviewWaitingTime distribution overall` spreads the waiting times of the range across bins. `fluxion pr explain <number>` shows the facts behind one pull request's values.

## Setup

Requirements: Node.js 26+, [pnpm](https://pnpm.io) 12, [git](https://git-scm.com) and the [GitHub CLI](https://cli.github.com) (`gh`).

```bash
gh auth login        # once; add --hostname <host> for GitHub Enterprise
git clone https://github.com/Sejdii/fluxion.git
cd fluxion
pnpm install
```

## Link the command

Fluxion analyses the git repository you run it in, so you need to call it from other repositories. Link it globally:

```bash
pnpm setup                                 # once; adds pnpm's global bin directory to PATH
pnpm add --global link:./packages/cli      # run from the clone
fluxion --help
```

Open a new shell after `pnpm setup`. The link points at your clone, so edits take effect immediately. (`pnpm link --global` no longer exists in recent pnpm versions.) To remove it: `pnpm remove --global @fluxion/cli`. Inside the clone you can also use `pnpm fluxion <args>`.

## Usage

Run it inside a repository that has a GitHub remote, on `github.com` or on a GitHub Enterprise host:

```bash
fluxion pr prsMerged total monthly
```

```text
period   prsMerged  n
2026-09  0          0
2026-10  4          4
2026-11  1          1
```

Grammar: `fluxion <family> <metric> <statistic> <period>`

Periods: `daily`, `weekly` (ISO weeks, starting Monday and labelled by that Monday), `monthly`, `yearly` and `overall` (a single value over the whole range). With a work schedule, `daily` has no rows for non-working days (see [Review time metrics](#review-time-metrics)).

| Option | Meaning |
|--------|---------|
| `--since <date>` | First merge date, `YYYY-MM-DD` (default depends on the period, see below) |
| `--until <date>` | Last merge date, `YYYY-MM-DD` (default: today) |
| `--json` | Print JSON with the same rows as the table (never selected automatically, even when piped) |
| `--work-days <days>` | Measure review times in working time on these days: a range (`mon-fri`) or a list (`mon,wed,fri`) |
| `--work-hours <hours>` | Working hours as `HH:MM-HH:MM` |
| `--timezone <zone>` | IANA time zone the working hours and the calendar dates are read in, e.g. `Europe/Warsaw` |
| `--migration <path>` | File that declares [migrated repositories](#migrated-repositories) (default: `migration.yaml` in the current folder, if present) |

- Default range, ending at `--until`: `daily` 30 days, `weekly` 90 days, `monthly` the last 12 months, `yearly` the last 4 years (both counting the current one), `overall` everything.
- Pull requests are counted by the calendar date of their merge: the date in the time zone of the [work schedule](#working-time), or in UTC without one. `--since`, `--until`, periods and today are all such dates. Both bounds are inclusive. Periods without merged PRs still appear, with `n` = 0 (and `-` instead of a value for median and p90).
- The unfinished period is marked `(in progress)` in the table and `"inProgress": true` in JSON.
- Repository selection: inside a git repository it is used; in a plain folder Fluxion scans downward for repositories (stopping at the first `.git`, skipping hidden folders and `node_modules`). `--repos a,b` (or a repeated flag) takes paths relative to the current folder instead.
- A remote counts as GitHub when `gh` is logged in to its host (`gh auth status`). `origin` is used if it is one, otherwise the first other remote that is. The remote must name the real hostname, not an SSH alias, and `GH_HOST` does not change which host is called.
- All current repositories of one query must be on the same host; otherwise `metric` fails (exit `1`) and lists them by host, so narrow with `--repos`. The dashboard still starts, groups the repositories by host and selects the host with the most of them; choosing a repository on another host switches the selection to it.
- Several repositories are pooled: their merged PRs are combined before statistics, so a median is over all PRs, not an average of per-repository medians. If one repository fails, the command fails (exit `2`) and names it on stderr.
- `fluxion --help` and `fluxion pr --help` list the available metrics and statistics.
- Results go to stdout and errors to stderr. Exit codes: `0` success, `1` usage mistake, `2` data problem (`gh` missing or not logged in, no git repositories found, no GitHub remote).
- GitHub search returns at most 1000 pull requests per query; for larger ranges narrow `--since` and `--until`.

### Migrated repositories

When a repository migrated to another host, owner or name, declare it in `migration.yaml` in the folder you run Fluxion in (or pass `--migration <path>`), so its history is not cut off at the migration:

```yaml
migrations:
  - host: mycompany.ghe.com            # host-wide: same owner and name on the former host
    from: 2026-03-10                   # first day read from the current repository
    former:
      - host: github.mycompany.com
        until: 2026-03-07              # last day read from the former repository
  - repository: mycompany.ghe.com/team/web   # per repository: replaces the host-wide entry
    from: 2026-04-02
    former:
      - repository: github.mycompany.com/legacy/web
        until: 2026-04-01
```

- Dates are inclusive UTC merge dates, whatever time zone the work schedule has. Pull requests of a location dated outside its days are ignored, so copied pull requests are not counted twice.
- The days between an `until` and the `from` that follows are a migration gap, read from neither location. Use it to leave out the day a migration tool merged everything.
- A repository that migrated more than once lists several `former` locations. Every one but the oldest needs its own `from`, and their days must not overlap.
- `former` may be left out, for example when the former host is gone. Then everything before `from` is a gap.
- Under a host-wide entry, a former repository that is not found is named in a notice and contributes nothing. A repository found on none of its former hosts is treated as new and read in full. GitHub answers "not found" for a missing permission too, so check these notices.
- Under a per-repository entry, a former repository that is not found fails the query (exit `2`). So does any other failure to read a former repository. Former hosts need `gh auth login --hostname <host>` like any other.
- A period with some gap days is marked `partial (migration)`; one with no counted days has no value. The dashboard's single value over a range with gap days is marked `partial (migration)` too.
- The table and `--json` (`migration`, and `partial` and `noCountedDays` on rows) say what was applied, and so does the dashboard. The dashboard reads the file at startup.
- A missing file given by `--migration`, or an invalid file, is a usage error (exit `1`). `explain` looks only at the current repository.

### Exporting former history

A former host can be removed at any time. Save the history of former repositories to disk while it is still there:

```sh
fluxion migration export --repos web,api
```

| Option | Meaning |
|---|---|
| `--repos <paths...>` | Required. Repositories whose former repositories to export |
| `--migration <path>` | The file that declares them (default: `migration.yaml` in the current folder) |
| `--force` | Export again what is already recorded |

- Every former location of each selected repository is saved, from the first merged PR up to its `until`, which must have passed. Current repositories are never exported.
- The files are written under `exports/` next to `migration.yaml`, and recorded in it. Your comments are kept, and paths are relative to the file.
- A host-wide entry records `files` per `owner/name`, and `notFound` for repositories that do not exist on the former host. A per-repository entry records `file`, and a repository that is not found fails.

```yaml
migrations:
  - host: mycompany.ghe.com
    from: 2026-03-10
    former:
      - host: github.mycompany.com
        until: 2026-03-07
        files:
          team/api: exports/github.mycompany.com/team/api.json
        notFound:
          - team/new-service
```

- From then on a recorded export is read instead of the former host, with the same results and without logging in to it. A repository under `notFound` is treated as new for that location. A missing or broken export, or one that ends before `until`, fails the query (exit `2`).
- Each repository is recorded as it finishes, so running the command again continues where it stopped. A failure exits `2`, leaves no partial file and keeps an existing export.
- An export holds no titles, code or comment text. It does hold user logins. It may become the only copy of that history, so keep it somewhere safe.

### Review time metrics

`reviewWaitingTime` and `totalReviewTime` are measured in **hours** (shown in the column header, rounded to 2 decimals) and support `median` and `p90`:

```bash
fluxion pr reviewWaitingTime median monthly --since 2026-01-01
```

```text
period   reviewWaitingTime (hours)  n
2026-01  18.15                      7
2026-06  0.22                       35
2026-07  3.39 (low n)               4
2026-10  -                          0
```

- The clock starts when the PR is ready for review (creation, or leaving draft); draft time is not counted.
- Waiting time ends at the first comment or review by a human reviewer (not the author, not a bot). A PR with no such response uses its merge as the first response, so its waiting time is its total review time.
- A period with fewer than 5 merged PRs is a low sample: the median is flagged `(low n)` and p90 shows `-`. `-` also means no merged PRs.
- A value of `0` means a response came at the moment the PR became ready.

#### Distribution of review waiting time

`reviewWaitingTime` also supports the `distribution` statistic: how the merged PRs of the range spread across fixed bins of waiting time, the same bins the dashboard draws. It works only with the `overall` period; any other period is a usage error (exit `1`). The range follows the `overall` defaults, and `--since`, `--until`, `--repos`, the work schedule flags and `--migration` all apply.

```bash
fluxion pr reviewWaitingTime distribution overall --since 2026-01-01
```

```text
bin      n  share
0-1h     5  25%
1-4h     8  40%
4-8h     3  15%
8-24h    2  10%
24-48h   1  5%
48-120h  0  0%
120h+    1  5%
```

- The bins are 0–1, 1–4, 4–8, 8–24, 24–48 and 48–120 hours, then 120 hours and more. Each includes its lower edge and excludes its upper one.
- `share` is the bin's share of the range's merged PRs, rounded to a whole percent; `-` when there are none. The median and p90 are not repeated.
- Above the table come the `working time:` and migration lines when they apply, then `(low n)` when the range has fewer than 5 merged PRs and `partial (migration)` when part of the range has no history.
- `--json` prints `range`, `unit`, the total `n` and `bins` as `{ lower, upper, n }` in hours, with `upper: null` for the last bin. `lowSample` and `partial` appear (as `true`) only when they apply, and `workSchedule` and `migration` as for the other metrics.

#### Working time

By default review times count every hour of the clock. Pass any of `--work-days`, `--work-hours` or `--timezone` to measure `reviewWaitingTime` and `totalReviewTime` in working time instead. Missing flags default to Monday–Friday, `09:00-17:00` and this machine's time zone.

```bash
fluxion pr reviewWaitingTime median monthly --work-days mon-fri --work-hours 07:00-18:00 --timezone Europe/Warsaw
```

- Only working hours on working days count. Ready at 18:00 Monday and first comment at 08:00 Tuesday, with hours 07:00–18:00, is 1 hour.
- An activity outside working time counts as happening at the end of the last working hours before it. A PR that becomes ready outside working time starts counting at the next start of working hours.
- A duration with no working time is `0` and stays in the statistics.
- Hours are read in local wall-clock time, so a daylight-saving day can be an hour shorter or longer.
- The time zone also sets the [calendar dates](#usage), so a merge on Monday just after local midnight counts on Monday. Turning working time on can therefore move PRs between periods. Passing only `--work-days` or `--work-hours` selects this machine's time zone. Timestamps shown by `explain` and the dashboard's "fetched at" time stay in UTC.
- The table starts with a `working time:` line and `--json` includes `workSchedule`, only when a schedule is set. Size, comments, reviewers and PRs merged are not measured differently.
- The `daily` period (on `metric` and the dashboard) has no days for non-working days. A PR merged on one counts on the closest working day before it, or on the first working day of the range when there is none before it. The weekday is that of the calendar date of the merge. A `daily` range with no working day is a usage error. Other periods are unchanged.
- Invalid input (hours that do not start before they end, an unknown time zone, an empty day list, a malformed time) is a usage error (exit `1`).
- `fluxion pr explain <number>` takes the same three flags (same defaults and validation). It then labels the first-response wait and the review-time values `(working time)`, adds a `working time:` line, and still shows the raw timestamps; `--json` includes `workSchedule` and `firstResponseWorkingHours` only when a schedule is set.
- `fluxion` (the dashboard) takes the same three flags (same defaults and validation, checked at startup) as the schedule it starts with. `/api/pr` accepts `workDays`, `workHours` and `timezone` query parameters that override it, applies the schedule to the selected range, accepts `workSchedule=off`, answers an invalid value with a `400`, and echoes `workSchedule` only when one is set.
- The dashboard always opens on the last 12 months by month, and each load fetches only the selected range. While it loads, the dashboard says how many merged PRs it is fetching, from a count asked of `/api/pr/count`.
- `/api/pr/count` takes the same work schedule parameters, and `/api/calendar` answers `{ timeZone }`: the time zone of the schedule the dashboard started with, or `null`.
- `repos` in an API request may name repositories inside the current folder, and the ones given to `--repos`, even outside it. Any other path is answered with a `400`.
- Each metric in the `/api/pr` response carries its `rows`, its `singleValue` (the single value over the range: `n`, `values` per statistic and the low sample and partial flags) and its `trend`. The former `compare` and `largeLoadThreshold` parameters are ignored.
- The dashboard loads through a job so that a large repository does not hit a gateway timeout. `POST /api/pr/jobs` takes the same query parameters as `/api/pr`. A query that finishes within a second is answered like `/api/pr`; otherwise the answer is `202` with `{ jobId, progress: { fetchedMonths, totalMonths } }`. `GET /api/pr/jobs/<jobId>` answers `202` with the progress while the job runs, then the dashboard or the error; the server keeps the 20 results that finished last. Cancel in the loading view stops waiting; the server finishes the fetch, so a retry reuses the months it cached.

### Size, comments and reviewers metrics

`prSize`, `comments` and `reviewers` are per-PR measures that support `median` and `p90`, with the same low-sample rules:

- `prSize` (lines): additions plus deletions, no exclusions.
- `comments`: human issue comments, inline review comments and non-empty review bodies, including the author's replies. Bots are excluded.
- `reviewers`: distinct humans other than the author who commented or submitted a review. People who were only asked to review do not count.
- Only the first 100 comments and reviews, and the first 20 inline review threads (20 comments each), of a PR are read.

### Trend

The dashboard leads with the trend of each metric across the periods of the range, its only comparison, such as `↘ 38% faster`, `→ steady` or `~ no clear trend`. It compares the median of the first periods with the median of the last ones; each end is a third of the usable periods, at most 10 days, 8 weeks, 3 months or 2 years. Periods in progress and low samples are left out, and so are partial periods of PRs merged.

- A difference under 10% is `steady`. Otherwise a Mann-Kendall test at 95% has to agree with the direction, or the trend is `no clear trend`. With fewer than 6 usable periods it is `not enough periods`.
- Review durations read faster or slower, PR size larger or smaller, and the counts more or fewer. Only review durations and PRs merged colour a trend as better or worse.
- `/api/pr` returns each metric's `trend`: `verdict` (`rising`, `falling`, `steady`, `noClearTrend` or `notEnoughPeriods`), `percent`, the `first` and `last` ends, `fit` for a clear trend, `smoothed` and `steps`. The response also names its `period`.

### Explaining one pull request

`fluxion pr explain <number>` prints every metric's value for one pull request, with the facts behind them, so you can check a number by hand:

```bash
fluxion pr explain 35
```

```text
pull request #35 (merged)

facts
  ready for review   2026-11-21T15:40:26Z
  first response     2026-11-21T15:49:07Z (the merge)
  merged             2026-11-21T15:49:07Z
  comments counted   0
  reviewers counted  0

values
  prsMerged          1
  reviewWaitingTime  0.14 hours
  totalReviewTime    0.14 hours
  prSize             425 lines
  comments           0
  reviewers          0
```

- `--json` prints the same facts and values as JSON.
- `--repos <path>` picks the repository by relative path. It must resolve to exactly one repository: several (`--repos a,b`, a repeated flag, or a folder that holds several repositories) are a usage error (exit `1`).
- An unmerged pull request prints its facts and `not merged, no values`.
- A pull request number that does not exist in the repository is a data error (exit `2`).

## Development

```bash
pnpm test        # unit and integration tests with coverage
pnpm lint
pnpm typecheck
pnpm gate        # the full quality gate
```

Architecture decisions are in [docs/adr](docs/adr).
