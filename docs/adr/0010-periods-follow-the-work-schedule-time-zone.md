# Periods follow the work schedule time zone

When a work schedule is set, calendar dates are read in its time zone, and in UTC without one. Periods, the range, the previous range, today, the in-progress mark and the weekday used to skip non-working days are all made of these calendar dates, so a team sees a merge on the day it made it. This supersedes the last sentence of ADR-0004.

Fetching and caching stay in UTC: the month cache of ADR-0005 and its keys do not change. The core asks the source for the UTC dates that cover the zoned range and trims the result. Only the merged PR count takes exact first and last instants, because it cannot be trimmed afterwards. Migration dates of ADR-0008 also stay UTC, so that changing the zone never changes which location a PR is read from or breaks an export. A period is partial when its calendar dates include a gap date; the few hours at the edges are an accepted inaccuracy.

We rejected a separate calendar time zone setting, which adds a second zone that would almost always equal the first. We rejected local buckets over a UTC range, because the periods would not add up to the range totals. We rejected keeping UTC, because late and early merges land on the wrong day, week or month.

The costs: turning working time on can move PRs between periods, and passing only work days or work hours selects the time zone of the machine.
