# A metric definition declares what differs, including how it is presented

Follows ADR-0003 (metrics are registered definitions) and ADR-0017 (a metric group's result is metrics and panels). Everything that differs between metrics is declared by the metric definition in the core: the calculation, the metric options, the dashboard variants and the chart that groups them, the view kind, and the presentation (name, help text, preference, trend words and position). Core, CLI, API and web read these generically and never name a metric. The web receives the presentation as data, so it still imports only types from the core, and the group list carries each group's chart count for the loading screen. All definitions live in one folder, and a lint rule rejects a metric id used by name outside it.

We rejected keeping the presentation tables in the web: they are keyed by metric id, so a new metric would still mean editing the web, and a missed entry fails silently as a raw id or a wrong table. We rejected a fully generic table described column by column, which is more machinery than the two special views need, and registering each variant as a metric of its own, which would add metric ids to the CLI.

The cost is that the core holds text that only the dashboard shows.
