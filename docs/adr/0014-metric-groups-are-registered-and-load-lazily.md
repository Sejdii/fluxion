# Metric groups are registered, report their own availability and load lazily

A metric group (pull requests, git history, later DORA) is a definition in the core registry next to its metrics: an id, a label, an availability check and its metric definitions. `GET /api/groups` lists the groups with `{ id, label, description, available, reason? }` for the selected repositories, and the dashboard draws its group picker from that list, so a new group adds no picker code. Availability is a property of the whole selection, not of one repository: a group is unavailable when any selected repository cannot serve it, and the reason names that repository. Each group keeps its own endpoint family (`/api/pr/*`, later `/api/git/*`) and its own errors.

The dashboard fetches nothing for a group until the user opens it, including the pull request count, the jobs and the local cache summary, so a user who only wants git history never touches `gh`. A loaded group's result stays in memory for the same selection. A changed selection or Refresh marks every group stale, and a group reloads when next opened. The `gh` check is read-only (`gh auth status` once per host), cached for the session and repeated on Refresh.

We rejected hard-coding group ids in the web (every new group would touch every layer, as ADR 0003 already argued for metrics), and putting availability on each repository option (the reason depends on the whole selection). We rejected loading every group at startup because it makes a non-GitHub user pay for, and fail on, data they did not ask for.

Superseded in part by ADR-0022: there is no core registry of groups. Each product implements the metric group interface and `cli` passes the list to the dashboard.
