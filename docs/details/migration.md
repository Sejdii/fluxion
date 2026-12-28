# Migrated repositories

[← Back to README](../../README.md)

When a repository moved to another host, owner or name, its old pull requests stay in the old place. Declare the move in a file, so Fluxion reads the history from both places and it is not cut off at the migration.

## The `migration.yaml` file

Put `migration.yaml` in the folder you run Fluxion in, or pass `--migration <path>`.

```yaml
migrations:
  - host: mycompany.ghe.com # host-wide: same owner and name on the former host
    from: 2026-03-10 # first day read from the current repository
    former:
      - host: github.mycompany.com
        until: 2026-03-07 # last day read from the former repository
  - repository: mycompany.ghe.com/team/web # per repository: replaces the host-wide entry
    from: 2026-04-02
    former:
      - repository: github.mycompany.com/legacy/web
        until: 2026-04-01
```

## Rules

- Dates are inclusive UTC merge dates, whatever time zone the work schedule has. Pull requests of a location dated outside its days are ignored, so copied pull requests are not counted twice.
- The days between an `until` and the `from` that follows are a **migration gap**, read from neither location. Use it to leave out the day a migration tool merged everything.
- A repository that migrated more than once lists several `former` locations. Every one but the oldest needs its own `from`, and their days must not overlap.
- `former` may be left out, for example when the former host is gone. Then everything before `from` is a gap.
- Former hosts need `gh auth login --hostname <host>` like any other.

## Repositories that are not found

- Under a host-wide entry, a former repository that is not found is named in a notice and contributes nothing. A repository found on none of its former hosts is treated as new and read in full.
- GitHub answers "not found" for a missing permission too, so check these notices.
- Under a per-repository entry, a former repository that is not found fails the query (exit `2`). So does any other failure to read a former repository.

## Output

- A period with some gap days is marked `partial (migration)`. One with no counted days has no value. A period that only the range cuts off is marked [`partial period`](metrics.md#partial-periods) instead.
- The table and `--json` (`migration`, and `partial`, `migrationGap` and `noCountedDays` on rows) say what was applied, and so does the dashboard. The dashboard reads the file at startup.
- A missing file given by `--migration`, or an invalid file, is a usage error (exit `1`).
- `explain` looks only at the current repository.

## Exporting former history

A former host can be removed at any time. Save the history of former repositories to disk while it is still there:

```bash
fluxion migration export --repos web,api
```

| Option               | Meaning                                                                       |
| -------------------- | ----------------------------------------------------------------------------- |
| `--repos <paths...>` | Required. Repositories whose former repositories to export                    |
| `--migration <path>` | The file that declares them (default: `migration.yaml` in the current folder) |
| `--force`            | Export again what is already recorded                                         |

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

- From then on, a recorded export is read instead of the former host, with the same results and without logging in to it. A repository under `notFound` is treated as new for that location.
- A missing or broken export, or one that ends before `until`, fails the query (exit `2`).
- Each repository is recorded as it finishes, so running the command again continues where it stopped. A failure exits `2`, leaves no partial file and keeps an existing export.
- An export holds no titles, code or comment text. It does hold user logins and the emails of commit authors. Exports recorded before commit authors were kept (format version 1) are still read; record them again with `--force`, while the former host still exists, to judge them for [Agent PR share](metrics.md#agent-pr-share). It may become the only copy of that history, so keep it somewhere safe.
