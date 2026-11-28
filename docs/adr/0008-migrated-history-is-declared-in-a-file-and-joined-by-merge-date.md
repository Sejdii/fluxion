# Migrated history is declared in a file and joined by merge date

A repository that migrated keeps its history by declaring its former repositories in `migration.yaml`, with the merge dates each location is read for. Days between those dates form a migration gap that is read from neither, because migration tools can merge every copied pull request on one day. We rejected discovering migrations automatically, because a local clone usually knows only the current remote, and matching copied pull requests between hosts, because their dates and activity are not reliably preserved.

A host-wide entry covers repositories migrated together under the same owner and name. Under it, a repository that is not found on the former host is treated as new and named in a visible notice. Everywhere else a former repository that cannot be read fails the query. GitHub answers "not found" for a missing permission too, so the notice is the only guard against losing history silently; we accepted that rather than require every new repository to be listed by hand.

An export of a former repository's pull request activity is read instead of the server whenever the file names one, so that results do not depend on whether the former host still exists. It stores the neutral activity records of ADR-0002, not metric values, so later metric definitions and work schedules still apply.
