# Fluxion

**Is your team getting faster?** Fluxion answers this with data from your pull requests.

It reads merged pull requests from GitHub and shows how they move through review: how long PRs wait for a first review, how long the whole review takes, how big PRs are, and more. It shows these numbers as **trends over time**, so you see if things get better or worse.

![Fluxion dashboard](docs/details/ui.png)

## What you can do

- **Open a dashboard** in your browser with every metric and its trend.
- **Print metrics in the terminal** as a table or as JSON, per day, week, month or year.
- **Combine many repositories** into one view.
- **Count only working hours**, so nights, weekends, public holidays and your own days off do not make review times look slow.
- **Keep history after a migration**, when a repository moved to another host or name.
- **Check one pull request by hand**, to see the facts behind each number.
- **Let an AI agent analyze trends.** The CLI prints plain tables or `--json`, so an agent (for example Claude Code) can run it, read the numbers and explain what changed.

It works with `github.com` and GitHub Enterprise. Fluxion is in an early stage.

## Metrics

| Metric              | What it measures                                         |
| ------------------- | -------------------------------------------------------- |
| `reviewWaitingTime` | Time from "ready for review" to the first human response |
| `totalReviewTime`   | Time from "ready for review" to merge                    |
| `prsMerged`         | Number of merged PRs                                     |
| `prSize`            | Lines added plus lines deleted                           |
| `comments`          | Human comments on a PR                                   |
| `reviewers`         | Different people who reviewed a PR                       |

Details: [docs/details/metrics.md](docs/details/metrics.md). Terms: [GLOSSARY.md](GLOSSARY.md).

## Install

You need:

- [Node.js](https://nodejs.org) 26, the version in `.nvmrc`
- [pnpm](https://pnpm.io) 12
- [git](https://git-scm.com) 2.41 or newer
- [GitHub CLI](https://cli.github.com) (`gh`)

```bash
gh auth login                    # add --hostname <host> for GitHub Enterprise
git clone https://github.com/Sejdii/fluxion.git
cd fluxion
pnpm install                     # also turns on the git hooks in .githooks
```

Make the `fluxion` command available everywhere:

```bash
pnpm setup                                 # once; then open a new shell
pnpm add --global link:./packages/cli      # run inside the clone
fluxion --help
```

The link points to your clone, so your changes work at once. To remove it: `pnpm remove --global @fluxion/cli`.

## Use

Go to a git repository that has a GitHub remote, and run Fluxion there.

### Dashboard

```bash
fluxion
```

This opens the dashboard in your browser on port 7437, so the URL stays the same. Change that port with `fluxion port default <n>`, or use `--port` for one run. More: [docs/details/dashboard.md](docs/details/dashboard.md).

### Terminal

```text
fluxion pr <metric> <statistic> <period> [options]
```

```bash
fluxion pr prsMerged total monthly
fluxion pr reviewWaitingTime median weekly --since 2026-01-01
fluxion pr reviewWaitingTime distribution overall
fluxion pr reviewWaitingTime weekdays overall
fluxion git commits weekdays overall
fluxion pr explain 35
```

```text
period   reviewWaitingTime (hours)  n
2026-01  18.15                      7
2026-06  0.22                       35
2026-07  3.39 (low n)               4
```

- **Statistics:** `total`, `median`, `p90`, `distribution`, `weekdays`. `weekdays` splits review waiting time, total review time or comments over the whole range by the weekday each PR became ready for review, as median and p90. `git linesChanged weekdays` and `git commits weekdays` give the daily rate, total and number of days of each weekday; `--part` picks changed, added or deleted lines.
- **Periods:** `daily`, `weekly`, `monthly`, `yearly`, `sprint`, `overall`. Set the sprint once with `fluxion sprint set <start> <end>`, the first and last day of any one sprint. Sprints repeat back to back from it, each labelled by its start date. Without `--since` a sprint query covers the last 12 sprints. `fluxion sprint` shows the current sprint and `fluxion sprint reset` removes it.
- **Useful options:** `--since`, `--until`, `--repos`, `--json`.

### Working time

```bash
fluxion pr reviewWaitingTime median monthly --work-days mon-fri --work-hours 09:00-17:00 --timezone Europe/Warsaw
```

### With an AI agent

Ask your agent to run Fluxion and explain the results, for example:

> Run `fluxion pr reviewWaitingTime median weekly --json` and `fluxion pr prSize median weekly --json`. Is review getting slower? Is PR size a reason?

`fluxion --help` and `fluxion pr --help` list all metrics, so the agent can find the right command itself.

### Many repositories

Run Fluxion in a folder that holds several repositories. It finds them all and combines their PRs. Use `--repos a,b` to pick some of them.

## Learn more

| Topic                                    | File                                                         |
| ---------------------------------------- | ------------------------------------------------------------ |
| Commands, periods, options, exit codes   | [docs/details/cli.md](docs/details/cli.md)                   |
| How each metric is measured              | [docs/details/metrics.md](docs/details/metrics.md)           |
| Dashboard                                | [docs/details/dashboard.md](docs/details/dashboard.md)       |
| Working time                             | [docs/details/working-time.md](docs/details/working-time.md) |
| Migrated repositories and history export | [docs/details/migration.md](docs/details/migration.md)       |
| Architecture decisions                   | [docs/adr](docs/adr)                                         |

## Holiday data

Public holidays come from [date-holidays](https://github.com/commenthol/date-holidays), bundled with Fluxion and used unmodified. Its holiday data is licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Development

```bash
pnpm test        # unit and integration tests with coverage
pnpm lint
pnpm format      # format all files with Prettier
pnpm typecheck
pnpm build       # build the web app
pnpm e2e         # Playwright tests; builds the web app first
pnpm gate        # the full quality gate
```

Inside the clone you can also run `pnpm fluxion <args>`.

On Linux or WSL, run `pnpm exec playwright install-deps chromium` once (needs sudo) to install the system libraries the browser needs.
