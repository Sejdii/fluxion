---
name: verify
description: Use Fluxion as a user would, on the command line and the dashboard, and show what you saw. Use when a change affects what the command line or the dashboard shows, or to check how something behaves or looks in the running app.
---

# Verify

Tests show that a change behaves. **Verify** shows what a user sees: run the app on this repository, look at the result, and show it.

Run every command from the repository root. Read this repository, or a throwaway one you created in `<run>` (the run folder, below) and pass as `--repos <run>/<name>`.

## 1. Command line

Make a **run folder** with `mktemp -d` and write its literal path for `<run>` below, because shell variables do not survive between commands. Every `pnpm fluxion` command starts with `FLUXION_HOME=<run>/home`, which keeps the user's settings and local cache out of the run.

```bash
FLUXION_HOME=<run>/home pnpm --silent fluxion pr prsMerged total monthly
FLUXION_HOME=<run>/home pnpm --silent fluxion git commits total monthly
FLUXION_HOME=<run>/home pnpm --silent fluxion --help
```

`pr` commands fetch from GitHub and can take half a minute. `git` commands read local history.

## 2. Dashboard

The server serves a built dashboard, so build after every change under `packages/`. Then save a screenshot of one metric, named by its group tab and its card title:

```bash
pnpm build
node .claude/skills/verify/scripts/screenshot.mjs "Pull requests" "PRs merged" <run>/prs-merged.png
```

Without a URL the script starts its own dashboard on this repository, on a free port and with a temporary `FLUXION_HOME` of its own, and stops it when it is done. That home starts with a copy of this repository's local cache from yours (`FLUXION_HOME`, otherwise `~/.fluxion`), if there is one, and none of your settings, so ended months it holds are not fetched again and a run never changes your cache.

To use a server of your own, for `--repos`, for settings or data that must last between screenshots, or to keep it running, start it as a background task, pass the URL it prints as `Fluxion dashboard: <url>` first, and stop it when you are done. The script leaves that server running:

```bash
FLUXION_HOME=<run>/home pnpm --silent fluxion --port 0 --no-open
node .claude/skills/verify/scripts/screenshot.mjs <url> "Pull requests" "PRs merged" <run>/prs-merged.png
```

When the script fails it exits with 1 and still saves what the page showed, so an error state can be checked too; a wrong card title also lists the titles of that group. Open the PNG and look at it: layout, labels, numbers, empty or clipped areas. `--period Day|Week|Month|Year|Sprint` picks the period, and `--data` opens the data table and prints it.

`--width <px>` loads the page and saves the screenshot at that width, 1440 without it. Use it to check a narrow layout: a viewport set in `--steps` does not keep its width in the screenshot.

For a change that needs another click, a key press, a hover or a setting, write only those steps to `<run>/steps.mjs` and add `--steps <run>/steps.mjs`. They run after the metric has loaded and before the data and the screenshot. The default export gets `page`, `loaded()`, which waits until the dashboard has finished loading, and `expect`:

```js
export default async function ({ page, loaded, expect }) {
  const band = (index) => page.locator('.chart .hover').nth(index);
  await band(1).dragTo(band(3));
  await loaded();
  await expect(page.getByRole('button', { name: 'Zoom out' })).toBeVisible();
}
```

To zoom, drag between `.chart .hover` bands, one band per period, as `e2e/chart-drag.ts` does, never between screen positions.

### Several repositories

This checkout is one repository. To verify anything across repositories, such as the repository picker or a breakdown by repository, create throwaway ones in the run folder. This makes 8, named `fluxion-verify/repo-01` and so on, with commits over the past year, and prints their paths:

```bash
node .claude/skills/verify/scripts/repositories.mjs <run> 8
```

Run it once per run folder: a second run fails on the repositories already there. Pass the printed paths to `--repos`, which takes every word after it, so put it after the metric on the command line:

```bash
FLUXION_HOME=<run>/home pnpm --silent fluxion git commits total monthly --repos <run>/repo-01 <run>/repo-02
FLUXION_HOME=<run>/home pnpm --silent fluxion --port 0 --no-open --repos <run>/repo-01 <run>/repo-02
```

The second starts a server of your own, for screenshots.

They exist only on disk, so verify with `git` metrics: GitHub has no pull requests for them. The dashboard selects repositories of one host at a time, and these are all on `github.com`. To verify several hosts, give one of them another remote with `git -C <run>/repo-08 remote set-url origin git@ghe.example.com:fluxion-verify/repo-08.git`.

## 3. Verify the change

1. **Exercise it.**
2. **Break it.**
3. **Show it.**

   When the change is visual and goes into a PR, attach the screenshots to it.
   Reference each in the body as `![what it shows](./after.png)`, keep the PNGs
   beside the body file in `<run>`, and pass each with `--attach <run>/after.png`
   to `gh pr create` or `gh pr edit`. The repository is public, so look at each
   image before attaching it.

Done when the reply shows, for each behaviour touched, the command, what you expected and what you got.

Then delete `<run>`, after any screenshots in it are attached to the pull request.
