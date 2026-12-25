# Dashboard

[← Back to README](../../README.md)

Run `fluxion` with no arguments to start the dashboard. It starts a local server and opens it in your browser.

```bash
fluxion
fluxion --port 4000 --no-open
```

| Option                                      | Meaning                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------- |
| `--port <n>`                                | Port for the dashboard (default: any free port)                           |
| `--no-open`                                 | Do not open the browser                                                   |
| `--repos <paths...>`                        | Repositories to show (see [cli.md](cli.md#repository-selection))          |
| `--work-days`, `--work-hours`, `--timezone` | The [work schedule](working-time.md) it starts with                       |
| `--migration <path>`                        | File that declares [migrated repositories](migration.md). Read at startup |

## Port

The dashboard listens on the **default port**, built in as 7437, so its URL stays the same between starts. The **port flag** (`--port`) always wins over it for that run, and `--port 0` means any free port for that run only. A busy port is an error that suggests `--port 0` or `fluxion port default random`; Fluxion never falls back to another port silently. Running two dashboards at once needs `--port 0` for the second one.

```bash
fluxion port default            # show it, and whether it is built in or set by you
fluxion port default 5599       # a number from 1024 to 65535
fluxion port default random     # any free port at each start
fluxion port default reset      # back to the built-in 7437
```

The default port is kept in `settings.json` in `~/.fluxion` (or `FLUXION_HOME`), next to the other settings. Changing it only affects the next start of the dashboard. If `settings.json` holds a port that cannot be used, the dashboard stops with an error naming the file; `fluxion port default reset` repairs it.

## Behaviour

- The dashboard always opens on the last 12 months by month. Each load fetches only the selected range.
- While it loads, it says how many merged PRs it is fetching.
- Each metric shows its trend across the periods of the range.
- Drag across a metric's chart to zoom: the range becomes the periods you select, and everything is recalculated for it. The highlight shows the first and last day you will get, and Escape cancels. A selection needs 2 or more periods; a drag within one period is a click. If the selection has fewer than 6 periods, too few for a trend, a finer period is used (year, month, week, day). Sprint periods are kept. Zooming needs a mouse.
- **Zoom out**, the button floating at the bottom of the screen, returns to the range and period from before the last zoom, one zoom at a time. Applying another range or other repositories in Settings clears the zoom history. It is not saved between starts.
- Under Total review time, the review time map places every merged PR of the range by its review waiting time (across) and its review completion time (up), both on a log scale, sized by its comments. Dashed lines mark the medians of the PRs shown. PRs with no human response sit in a lane of their own. Click a period on the chart to narrow the map to it, and again to return; click a dot for the PR's timeline and a link to it. The map shows no author names.
- Under Total review time, above the review time map, the Merged within a day panel shows the share of merged PRs merged within [one day](metrics.md#merged-within-a-day) of being ready for review. It says which limit it uses, and reads like the Commented PRs panel below: one stacked bar per period (within a day and longer), the share over the whole range and a trend verdict, where a rising share is "faster". It is not a metric in the picker.
- Under Comments, the Commented PRs panel shows the share of merged PRs with at least one human comment or review: one stacked bar per period (commented and not commented, with the share above it), the share over the whole range, and a trend verdict. Hover or focus a bar for "N of M PRs". Periods with fewer than 5 PRs are marked `*` and left out of the trend. It follows the period, range, repositories and work schedule time zone of the dashboard, and it is not a metric in the picker.
- Agent PR share has a toggle, Include co-authored (the default) or Only author, which changes only that metric and is not saved between starts. Below the chart, Manage agents opens the Agent list. See [Agent PR share](metrics.md#agent-pr-share).
- The Agent list is a drawer that adds, disables, removes and resets the entries that identify agents. Manage agents opens it, from Settings on every metric and from below the charts that read agents. It also holds Count agents as human reviewers, off by default, which counts the accounts on the agent list in Review waiting time, Total review time, Comments and Reviewers. A change in the drawer takes effect at once, without Apply. The checkbox is not saved between starts, and is separate from Include co-authored or Only author. See [Include agents](metrics.md#include-agents).
- Agent commit share, in the Git history group, has its own Include co-authored or Only author toggle, separate from the one on Agent PR share, and the same Manage agents button below it. See [Git history](metrics.md#git-history-git-family).
- When the repositories are on several GitHub hosts, it groups them by host and selects the host with the most of them. Choosing a repository on another host switches the selection to it.
- A single value over a range with migration gap days is marked `partial (migration)`.

## HTTP API

The dashboard reads its data from a small local API.

- `POST /api/pr/jobs` returns the dashboard data (see Jobs below). Each metric carries its `rows` (each with its `period` and the first and last day it covers, `since` and `until`), its `singleValue` (the single value over the range: `n`, `values` per statistic and the low sample and partial flags) and its `trend`. The former `compare` and `largeLoadThreshold` parameters are ignored.
- `POST /api/pr/jobs` accepts `workDays`, `workHours` and `timezone` query parameters that override the startup schedule, and `workSchedule=off`. It applies the schedule to the selected range, answers an invalid value with a `400`, and echoes `workSchedule` only when one is set.
- `fitPeriod=true` on `POST /api/pr/jobs` and `POST /api/git/jobs` uses a finer period than the asked one when the range has fewer than 6 periods of it. The answer's `period` says which one was used.
- `onlyAuthor=true` on `POST /api/pr/jobs` counts only the PRs that agents opened in `agentPrs`; on `POST /api/git/jobs` it counts only the commits with an agent as author in `agentCommits`.
- `includeAgents=true` on `POST /api/pr/jobs` counts the accounts on the agent list as human reviewers. The metrics that accept it say which reading they are in `includeAgents`. See [Include agents](metrics.md#include-agents).
- `GET /api/agents` answers `{ agents }`, each as `{ entry, builtIn, disabled }`. `POST /api/agents/entries` with `{ "entry": "..." }` adds or enables one, `DELETE /api/agents/entries?name=...` removes or disables one, and `DELETE /api/agents` resets the list. Each answers with the new list.
- `/api/pr/count` gives the number of merged PRs to fetch. It takes the same work schedule parameters.
- `/api/calendar` answers `{ timeZone }`: the time zone of the schedule the dashboard started with, or `null`.
- `repos` in an API request may name repositories inside the current folder, and the ones given to `--repos`, even outside it. Any other path is answered with a `400`.

### Jobs

The dashboard loads through a job, so that a large repository does not hit a gateway timeout.

- `POST /api/pr/jobs` is the only route for the dashboard data. It takes the period, `repos`, `since`, `until`, `refresh` and the work schedule parameters.
- A query that finishes within a second is answered by the start request itself, with the dashboard. Otherwise the answer is `202` with `{ jobId, progress: { fetchedMonths, totalMonths } }`.
- `GET /api/pr/jobs/<jobId>` answers `202` with the progress while the job runs, then the dashboard or the error. The server keeps the 20 results that finished last.
- Cancel in the loading view stops waiting. The server finishes the fetch, so a retry reuses the months it cached.
