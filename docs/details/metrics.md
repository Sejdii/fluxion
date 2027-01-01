# Metrics

[← Back to README](../../README.md)

The metrics below belong to the `pr` family and count **merged** pull requests. The `git` family is described [at the end](#git-history-git-family). Terms are defined in [GLOSSARY.md](../../GLOSSARY.md).

| Metric              | Unit  | Statistics                      | What it measures                                         |
| ------------------- | ----- | ------------------------------- | -------------------------------------------------------- |
| `prsMerged`         | count | `total`                         | How many PRs were merged                                 |
| `reviewWaitingTime` | hours | `median`, `p90`, `distribution` | Time from "ready for review" to the first human response |
| `totalReviewTime`   | hours | `median`, `p90`                 | Time from "ready for review" to merge                    |
| `prSize`            | lines | `median`, `p90`, `reviewTime`   | Additions plus deletions                                 |
| `comments`          | count | `median`, `p90`                 | Human comments on the PR                                 |
| `reviewers`         | count | `median`, `p90`                 | Distinct human reviewers                                 |
| `commentedPrs`      | share | `share`                         | Percent of merged PRs with a human comment or review     |
| `mergedWithinDay`   | share | `share`                         | Percent of merged PRs merged within a day                |
| `agentPrs`          | share | `share`                         | Percent of merged PRs that a coding agent worked on      |

## Low sample

A period with fewer than 5 merged PRs is a low sample: the median is flagged `(low n)` and p90 shows `-`. `-` also means no merged PRs.

## Partial periods

A period is marked partial when the range cuts it off (`partial period`) or a [migration](migration.md) gap falls in it (`partial (migration)`; a period with both says this). The current period of a range that ends today is cut off too, so it is marked both `(in progress)` and `partial period`. In `--json`, rows carry `partial: true`, and also `migrationGap: true` for a gap. A trend of a total leaves partial periods out. The value of the whole range is partial only because of a gap.

## Review time

`reviewWaitingTime` and `totalReviewTime` are measured in **hours** (shown in the column header, rounded to 2 decimals).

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

- The clock starts when the PR is ready for review (creation, or leaving draft). Draft time is not counted.
- Waiting time ends at the first comment or review by a human reviewer (not the author, not a bot, not an account on the [agent list](cli.md#agents)). A PR with no such response uses its merge as the first response, so its waiting time is its total review time.
- A value of `0` means a response came at the moment the PR became ready.
- By default every hour of the clock counts. To count only working hours, see [working-time.md](working-time.md).

### Distribution of review waiting time

`reviewWaitingTime` also supports the `distribution` statistic. It shows how the merged PRs of the range spread across fixed bins of waiting time — the same bins the dashboard draws.

It works only with the `overall` period; any other period is a usage error (exit `1`). The range follows the `overall` defaults, and `--since`, `--until`, `--repos`, the work schedule flags and `--migration` all apply.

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

## Size, comments and reviewers

- `prSize` (lines): additions plus deletions, no exclusions.
- `comments`: human issue comments, inline review comments and non-empty review bodies, including the author's replies. Bots and accounts on the [agent list](cli.md#agents) are excluded, also when an agent replies on its own PR.
- `reviewers`: distinct humans other than the author, so no bots and no agents, who commented or submitted a review. People who were only asked to review do not count.
- Only the first 100 comments and reviews, and the first 20 inline review threads (20 comments each), of a PR are read. A PR with more than that can, rarely, be missed as commented.

### Review time by size

`prSize` also supports the `reviewTime` statistic. It groups the merged PRs of the whole range into fixed bins of PR size and shows the median and p90 of review waiting time and total review time in each, pooled over every selected repository.

The dashboard shows it as a chart under PR size: waiting and total bars for each bin, with a median/p90 switch. A bin with fewer than 5 PRs is faded in the median view and has no p90.

On the command line it works only with the `overall` period; any other period is a usage error (exit `1`). The range follows the `overall` defaults, and `--since`, `--until`, `--repos`, `--include-agents`, the work schedule flags and `--migration` all apply.

```bash
fluxion pr prSize reviewTime overall --since 2026-01-01
```

```text
lines    n    waiting median  waiting p90  total median   total p90
<50      101  1.6h            5.1h         3.7h           11.9h
50-199   104  3.4h            13.4h        8.5h           18.5h
200-499  52   4.9h            24.4h        15.5h          72h
500-999  3    8h (low n)      -            22.3h (low n)  -
1000+    0    -               -            -              -
```

- The bins are under 50, 50–199, 200–499, 500–999, and 1000 lines or more.
- The durations are those of `reviewWaitingTime` and `totalReviewTime`, in hours, so the work schedule and PRs with no human response behave as they do there. `--include-agents` changes who is a human reviewer, and so the waiting time; it does not change PR size.
- A bin with 1 to 4 merged PRs is a low sample: its medians are flagged `(low n)` and p90 shows `-`. An empty bin keeps its row, with `-` in place of every value.
- Above the table come the `working time:` and migration lines when they apply, then `partial (migration)` when part of the range has no history.
- `--json` prints `range`, `unit`, the total `n` and `bins` as `{ lower, upper, n, waiting: { median, p90 }, total: { median, p90 } }`, with `upper` excluded from the bin and `null` for the last one. A bin with fewer than 5 PRs, empty included, carries `lowSample: true`. `partial` appears only when it applies, and `workSchedule`, `migration` and `damaged` as for the other metrics.

## Commented PRs

`commentedPrs` is the share, in percent, of a period's merged PRs that have at least one comment or review from a human reviewer (not the author, not a bot, not an agent; a deleted account counts as human) before the merge. It is the same rule as a first response that is not the merge itself. The uncommented share is `100` minus it. A period with fewer than 5 merged PRs is a low sample, and a period with none shows `-`.

```bash
fluxion pr commentedPrs share monthly
```

On the dashboard it is not in the metric picker: it is a panel under Comments.

## Merged within a day

`mergedWithinDay` is the share, in percent, of a period's merged PRs whose total review time is at most one day: 24 hours, or one working day of [working time](working-time.md) when a work schedule is set (8 hours for `08:00-16:00`, or 16 hours with [outside hours](working-time.md#outside-hours)). A PR that takes exactly that long counts, and so does one with no human response. A period with fewer than 5 merged PRs is a low sample, and a period with none shows `-`. The limit is fixed.

```bash
fluxion pr mergedWithinDay share monthly
```

On the dashboard it is not in the metric picker: it is a panel under Total review time.

## Include agents

`--include-agents` counts every account on the [agent list](cli.md#agents), bot or not, as a human reviewer. It is off by default. Other bots stay excluded, and the author of a PR is still never its reviewer.

```bash
fluxion pr reviewWaitingTime median monthly --include-agents
```

It works with `reviewWaitingTime`, `totalReviewTime`, `prSize`, `comments`, `reviewers` and `commentedPrs`, and is an error for other metrics. It does not change PR size itself, only the durations of [review time by size](#review-time-by-size). It does not change the total review time itself, only how the dashboard's review time map splits it into waiting and completion time. It is independent of `--only-author`.

## Agent PR share

`agentPrs` is the share, in percent, of a period's merged PRs that are **agent PRs**.

```bash
fluxion pr agentPrs share monthly
fluxion pr agentPrs share monthly --only-author
```

- By default a PR counts when an agent opened it, or at least one of its commits has an agent as author or co-author. `--only-author` counts just the PRs that an agent account opened. PR descriptions, footers and branch names are never read.
- Agents are the entries of the **agent list**: GitHub logins and commit emails, matched ignoring case, with or without the `[bot]` ending of a login. Dependency bots such as Dependabot and Renovate are not on it. See [the commands](cli.md#agents).
- `n` is the number of merged PRs that could be judged, and the table adds the number of agent PRs. `--json` rows carry `agents` as `{ agent, judged, unjudged }`.
- A PR from a version 1 [export](migration.md) has no commit authors. It counts if an agent opened it. Otherwise it cannot be judged unless `--only-author` is set, is left out of both numbers, and is reported in a `not judged` column.
- A period with fewer than 5 judged PRs is a low sample, and one with none shows `-`, not 0 %.
- GitHub returns at most 250 commits of a PR, so an agent that appears only in later commits of a larger PR is missed.

## Explaining one pull request

`fluxion pr explain <number>` prints every metric's value for one pull request, with the facts behind them. Use it to check a number by hand:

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
  agent PR           yes (claude)

values
  prsMerged          1
  reviewWaitingTime  0.14 hours
  totalReviewTime    0.14 hours
  prSize             425 lines
  comments           0
  reviewers          0
  commentedPrs       0 share
  agentPrs           100 share
```

- `--json` prints the same facts and values as JSON.
- `--repos <path>` picks the repository by relative path. It must resolve to exactly one repository: several (`--repos a,b`, a repeated flag, or a folder that holds several repositories) are a usage error (exit `1`).
- It takes the work schedule flags too; see [working-time.md](working-time.md).
- An unmerged pull request prints its facts and `not merged, no values`.
- A pull request number that does not exist in the repository is a data error (exit `2`).
- `explain` looks only at the current repository, not at [migrated history](migration.md).

## Git history (git family)

`fluxion git linesChanged|commits total|perDay <period>` and `fluxion git revertRate|agentCommits share <period>` read **lines changed**, **commits**, the **revert rate** and the **agent commit share** from the local git history of each repository, so it works for repositories on GitLab, Bitbucket or with no remote and never calls `gh`.

| Metric         | Unit    | Statistics                    | What it measures                                                    |
| -------------- | ------- | ----------------------------- | ------------------------------------------------------------------- |
| `linesChanged` | lines   | `total`, `perDay`, `weekdays` | Lines added plus lines deleted by the commits on the default branch |
| `commits`      | commits | `total`, `perDay`, `weekdays` | Commits that landed on the default branch, merge commits left out   |
| `revertRate`   | share   | `share`                       | Percentage of those commits that are revert commits                 |
| `agentCommits` | share   | `share`                       | Percentage of those commits that a coding agent worked on           |

```bash
fluxion git linesChanged total monthly --since 2026-01-01
```

```text
period   linesChanged (lines)  added  deleted  n
2026-01  5120                  3900   1220     41
```

- It is a **total** over the period and over all pooled repositories, never a median per commit, and it is separate from `prSize`, which is read per merged PR.
- `n` is the number of commits, without merge commits. For `linesChanged`, table and `--json` carry `added`, `deleted` and `changed` for every period; `--part changed|added|deleted` (default `changed`) chooses which one is the headline `value`.
- The **default branch** is the one `origin/HEAD` points to, otherwise a local `main`, otherwise a local `master`. The checked-out branch is never used and `git fetch` is never run. See [ADR 0016](../adr/0016-lines-changed-are-read-from-the-default-branchs-history-by-committer-date.md).
- A commit belongs to the period of its **committer date**, read as a calendar date in the work schedule time zone (UTC without one). With a work schedule, a commit on a non-working day belongs to the closest working day before it (with [outside hours](working-time.md#outside-hours) there are no such days).
- `perDay` is the **daily rate**: the total divided by the days of the period inside the range and up to today, working days with a work schedule, and calendar days without one or with outside hours. A period with no such day shows `-`.
- `commits` takes no `--part`, and its rows carry no `added`, `deleted` or `changed`.
- `revertRate` is the revert commits divided by the commits of the period, pooled over the repositories. A **revert commit** has a subject that starts with `Revert "`, which is what `git revert` and the GitHub Revert button write; a revert of a revert counts too. `n` is the commit count and `--json` rows carry `detail`, for example `4 of 125 commits`. A period without commits shows `-`, not 0 %, and is left out of the trend. It has no daily rate, no minimum number of commits and takes no `--part`.
- `agentCommits` is the **agent commits** divided by the commits of the period, shaped like `revertRate`: `detail` is for example `4 of 125 commits`, and it has no daily rate, no minimum number of commits and takes no `--part`. By default a commit counts when its author or a co-author is an agent; `--only-author` looks at the author alone. A co-author is any line of the message that starts with `Co-authored-by: Name <email>`, ignoring case.
- Agents are the entries of the same [agent list](cli.md#agents) as `agentPrs`. An entry matches a commit email, or the login in a GitHub noreply email such as `198982749+Copilot@users.noreply.github.com`. Author names and committers are never read, so an agent that commits with an ordinary email has to be listed by that email.
- `agentCommits` can differ from `agentPrs`: that one reads the commits of a PR before they are merged, and a squash merge can drop a co-author. A squash merge is usually authored by whoever opened the PR, so `--only-author` often reads near 0 %.
- Merge commits are not counted and add no lines. Each commit counts once, bots and all files count, binary files count as 0 and a renamed file counts only its edited lines.
- If `git` is missing, a repository has no commits or no default branch is found, the group is unavailable: the command prints the reason naming the repository and exits with `2`. One unavailable repository makes the whole group unavailable.
- It takes `--since`, `--until`, `--repos`, `--json` and the work schedule flags (not `--migration`). It waits as long as `git log` takes.
