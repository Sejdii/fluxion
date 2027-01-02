# Dashboard

[← Back to README](../../README.md)

Run `fluxion` with no arguments to start the dashboard. It starts a local server and opens it in your browser.

```bash
fluxion
fluxion --port 4000 --no-open
```

| Option                                                                         | Meaning                                                                   |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `--port <n>`                                                                   | Port for the dashboard (default: 7437, see [Port](#port))                 |
| `--no-open`                                                                    | Do not open the browser                                                   |
| `--repos <paths...>`                                                           | Repositories to show (see [cli.md](cli.md#repository-selection))          |
| `--work-days`, `--work-hours`, `--timezone`, `--holiday-country`, `--holidays` | The [work schedule](working-time.md) it starts with                       |
| `--outside-work-hours`                                                         | Counts [outside](working-time.md#outside-hours) the work schedule         |
| `--migration <path>`                                                           | File that declares [migrated repositories](migration.md). Read at startup |

## Port

The dashboard listens on port 7437, so its URL stays the same between starts.

- `--port <n>` uses another port for one run. `--port 0` means any free port.
- To run a second dashboard at the same time, start it with `--port 0`.
- A busy port is an error. Fluxion never picks another one on its own.

To change the default port:

```bash
fluxion port default            # show it
fluxion port default 5599       # a number from 1024 to 65535
fluxion port default random     # any free port at each start
fluxion port default reset      # back to 7437
```

The change applies from the next start. It is saved in `settings.json` in `~/.fluxion` (or `FLUXION_HOME`). If the saved port cannot be used, `fluxion port default reset` repairs it.

## Repository breakdown

With several repositories selected, the PRs merged, Lines changed, Total lines and Commits charts can show their repository breakdown: each period split into the part that each repository contributes, with each repository's value and share beside it, for the whole range or for the period being read. One repository can be isolated to follow it across periods. The parts add up to the pooled value, for the total and for a daily rate, and the trend, the heatmaps and the weekday figures stay pooled. For Total lines, each part is the size of that repository at the end of the period. Pull requests of migrated history count under the current repository. With more than 7 repositories, the chart names the 7 with the most PRs merged, or Commits for git history, over the range and puts the rest together as Other. Isolating Other shows the values of the repositories in it. The data table lists every repository. It is one choice for all charts, offered for 2 or more repositories, and is off when the dashboard starts.

## Metric rail

The column of metric cards beside the large chart can be hidden, so that the chart gets the full width, and shown again. It is one choice for the whole dashboard and the browser remembers it. On a narrow screen the cards are always shown, under the chart.
