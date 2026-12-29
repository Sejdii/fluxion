---
name: verify
description: Use Fluxion as a user would, on the command line and the dashboard, and show what you saw. Use before committing a change, or to check how something behaves or looks in the running app.
---

# Verify

Tests show that a change behaves. **Verify** shows what a user sees: run the app on this repository, look at the result, and show it.

Run every command from the repository root. `pnpm fluxion` then reads this repository; keep it that way by leaving `--repos` out.

## 1. Set up

Needs Node 26, pnpm, and `gh auth status` showing a login to github.com.

```bash
pnpm install
pnpm build
pnpm exec playwright install --only-shell chromium
mktemp -d
```

`pnpm build` builds the dashboard the server serves: run it again after every change under `packages/`. The browser is headless, so no screen is needed. On Linux, if it lacks system libraries, run `pnpm exec playwright install-deps chromium`.

The folder `mktemp` printed is the **run folder**. Write its literal path for `<run>` below, because shell variables do not survive between commands. Every `pnpm fluxion` command starts with `FLUXION_HOME=<run>/home`, which keeps the user's settings and local cache out of the run.

## 2. Command line

```bash
FLUXION_HOME=<run>/home pnpm --silent fluxion pr prsMerged total monthly
FLUXION_HOME=<run>/home pnpm --silent fluxion git commits total monthly
FLUXION_HOME=<run>/home pnpm --silent fluxion --help
```

`pr` commands fetch from GitHub and can take half a minute. `git` commands read local history.

## 3. Dashboard

Start the server as a background task:

```bash
FLUXION_HOME=<run>/home pnpm --silent fluxion --port 0 --no-open
```

It prints `Fluxion dashboard: <url>`. Save a screenshot of one metric, named by its group tab and its card title:

```bash
node .claude/skills/verify/screenshot.mjs <url> "Pull requests" "PRs merged" <run>/prs-merged.png
```

When the script fails it exits with 1 and still saves what the page showed, so an error state can be checked too; a wrong card title also lists the titles of that group. Open the PNG and look at it: layout, labels, numbers, empty or clipped areas. The script shows each metric as it first loads; for a change that needs a click, a hover or a setting, copy the script to `.claude/skills/verify/steps.mjs`, add those steps, run the copy, and delete it.

## 4. Verify the change

Sections 2 and 3 show the commands. Choose yours from what changed:

1. **Exercise it.** Run the command, or screenshot the metric, that reaches the changed code. A change that both surfaces show is checked on both.
2. **Break it.** Try one input that should fail, such as an unknown metric, a `--since` that is not a date, or a setting with a bad value. Check the message and the exit code.
3. **Show it.** In your reply, give each command with its output, and the path of each screenshot with what you saw in it.

Stop the dashboard task you started. Done when the reply shows, for every behaviour the change touches, what you expected and what you got, and the failing input with its result.
