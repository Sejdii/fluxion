# Fluxion

Fluxion measures whether a software team is getting faster, by showing trends in how pull requests move through review.

## Repositories

**Host**:
The server of a repository's GitHub identity, named by the hostname in its remote, such as `github.com` or a GitHub Enterprise hostname. The picker groups repositories by the host in their remote URL, read without `gh`; a repository with no remote has no host and is grouped last as "No remote". A repository whose host `gh` does not know has no GitHub identity, so pull request queries fail for it. All current repositories pooled in one pull request query are on the same host; a former repository may be on another.
_Avoid_: Server, instance, provider

**Migration**:
A repository moving from one location (host, owner and name) to another, taking its work with it.
_Avoid_: Transfer, move

**Current repository**:
The location of a repository today, the one its remote points to.
_Avoid_: New repository, target

**Former repository**:
A location a repository had before a migration. Each location is read for its own merge dates, and the dates of two locations of one repository never overlap. Every former location has a last day; all but the oldest also have a first day, and the oldest has none. A host or a repository has only one declared migration.
_Avoid_: Previous repository, previous host, old repository, source

**Migration gap**:
The UTC days of a migration whose merged PRs are counted from neither the former nor the current repository, such as the day a migration tool merged everything at once.
_Avoid_: Skipped days, excluded dates, blackout

**Export**:
A saved copy of a former repository's pull request activity, read instead of the former repository so that its history outlives its host.
_Avoid_: Backup, dump, snapshot

**Local cache**:
Saved copies of one repository's pull request activity for each month that had already ended when it was fetched. Fluxion reads them before it asks the host. They are kept until the user deletes them, and Fluxion can always fetch them again, unlike an export. The month in progress is never in the local cache.
_Avoid_: Export (for this), archive, backup

**Auto-save**:
The setting that writes the months fetched during normal use to the local cache. It is off unless the user turns it on. The local cache is read whether auto-save is on or off.
_Avoid_: Auto export

## Pull request lifecycle

**Agent**:
A coding tool that writes commits, opens pull requests or reviews them, such as Claude or Copilot, known by a GitHub login or a commit email on the **agent list**. Dependency bots such as Dependabot and Renovate are not agents.
_Avoid_: AI, bot, assistant

**Agent list**:
The logins and commit emails that identify **agents**, matched ignoring case. It has built-in entries, to which the user can add and whose entries the user can disable. It is one list for every pooled repository. Git history has no logins, so there a login is read from a GitHub noreply commit email, such as `198982749+Copilot@users.noreply.github.com`. Author names are never matched.
_Avoid_: Bot list, AI accounts

**Merged PR**:
A pull request that was merged. It is the only kind of pull request that the v1 metrics describe.
_Avoid_: Closed PR, finished PR

**Ready for review**:
The moment a pull request first becomes open to review: its creation if it was opened as a regular pull request, otherwise the moment it left draft. It is the start of every review duration.
_Avoid_: Opened, created (for durations)

**Human reviewer**:
A person, other than the pull request's author, who comments on or reviews the pull request. Bots and **agents** are never human reviewers, even an agent with an ordinary user account, unless **Include agents** is on. An account that no longer exists counts as a human.
_Avoid_: Participant, commenter

**Include agents**:
The **metric option** that counts every account on the **agent list**, bot or not, as if it were a **human reviewer**, in review waiting time, review completion time, the review time map, **review time by size**, **Comments**, **Reviewers** and **Commented PRs**. It is off by default and is one choice for all of them. Other bots stay excluded, and the pull request's own author is still never its reviewer.
_Avoid_: Count AI, include bots

**First response**:
The first comment or review by a human reviewer after the pull request is ready for review. If there is none, the merge itself counts as the first response. A pull request that is not merged and has no response has none yet.
_Avoid_: First review, first comment

## Metrics

**Metric group**:
A named set of metrics that read from the same kind of data, such as pull requests or git history. The user chooses one group at a time. Each group has an id, a label, an availability check and its metrics. A group is unavailable when the data it needs cannot be read for any one of the selected repositories, and the reason names that repository.
_Avoid_: Statistic group, category, source, family

**Metric definition**:
The one place that says what a metric is and how it differs from other metrics: its calculation, its statistics, how it is presented, its **view kind**, its **metric options** and its **variants**. Nothing outside it names a particular metric.
_Avoid_: Metric config, metric metadata

**View kind**:
The way the dashboard draws a metric that the usual chart, strip and table do not fit, declared by the metric definition. The product that owns the metric provides the drawing for its kind, and the dashboard chooses it by kind, never by metric.
_Avoid_: Metric type, special view

**Metric option**:
A choice that only some metrics accept, such as counting only the pull requests an agent opened. The metric definition declares it.
_Avoid_: Flag (for the concept), parameter

**Variant**:
Another reading of a metric that the dashboard offers as a switch on one chart, such as lines added or the daily rate. It is not a metric of its own on the command line.
_Avoid_: Sub-metric, derived metric

**Panel**:
An extra part of a group's result, next to its metrics, or of one metric (a **metric panel**), drawn by the dashboard according to its kind, with a drawing that the product provides. The dashboard chooses by kind of panel, never by group or metric.
_Avoid_: Widget, group view

**Review waiting time**:
The time from ready for review to the first response of a merged PR.
_Avoid_: Time to first review, pickup time

**Total review time**:
The time from ready for review to the merge of a merged PR.
_Avoid_: Cycle time, lead time

**Merged within a day**:
The share of the merged PRs of a period whose **total review time** is at most one day: 24 hours, or one **working day** of **working time** when a work schedule is set. A PR that takes exactly that long counts, and so does one with no human response. A **low sample** period is flagged and left out of its **trend**. A rising share is good. The dashboard shows it as a panel under total review time, not as a metric of its own.
_Avoid_: Reviewed within a day, fast PRs, same-day merge (a PR can be merged on the next calendar date and still count)

**Work schedule**:
The working weekdays, the daily working hours, the **holidays** and the time zone they are read in, which also sets the calendar dates. It is optional: without one, review durations count every hour of the clock. It also says whether time is counted **during** those hours, the default, or **outside hours**. The weekdays and hours always mean when the user is at work. It applies to every pooled repository of a query. It is set by flags on the `metric`, `explain` and dashboard commands; the dashboard API can override the one the dashboard started with per request.
_Avoid_: Business hours, office hours, calendar

**Outside hours**:
The choice of a **work schedule** that counts exactly the time the schedule leaves out: the hours of a working weekday before and after the working hours, and all of every other day and every **holiday**. It is for work done after a job, such as a side project, so with outside hours the working hours are also called job hours. Every **calendar date** then has counted time, so wherever Fluxion reads working days, all dates count.
_Avoid_: Reversed schedule, inverted schedule, free time, after hours (weekends and holidays count too)

**Holiday**:
A calendar date in the work schedule time zone on which nobody works although its weekday is a working one: a public holiday of the chosen country or region, or a day off the user listed. It is a whole day, and wherever Fluxion tells working days from non-working days it counts as non-working, as a weekend day does. With **outside hours** it is counted in full, as a weekend day is.
_Avoid_: Day off (for a weekend day), vacation, leave (one person's absence is not a holiday)

**Working time**:
The part of a review duration that the work schedule counts: inside the working hours on working days, or the rest of the clock with **outside hours**. Time that is not counted is skipped, and an activity in it counts as happening at the end of the last counted time before it. Review waiting time and total review time are measured in working time whenever a work schedule is set.
_Avoid_: Business time

**Working day**:
The length of one day of the work schedule's daily working hours, such as 8 hours for 09:00–17:00. With **outside hours** it is the rest of a 24-hour day, such as 16 hours for 09:00–17:00, although a non-working day has 24 counted hours. When review durations are measured in working time, a day of duration is a working day, not 24 hours.
_Avoid_: Business day, workday (for the unit)

**Review completion time**:
The time from the first response to the merge of a merged PR, so that review waiting time and review completion time make up its total review time. A PR with no human response has none, which is not the same as zero.
_Avoid_: Response-to-merge time, follow-up time, merge waiting time, discussion time

**PRs merged**:
The number of pull requests merged in a period. It counts by merge date.
_Avoid_: Throughput

**PR size**:
The lines added plus the lines deleted in a merged PR, with no exclusions.
_Avoid_: Diff size, change size

**Lines changed**:
The lines added plus the lines deleted by the commits that landed on a repository's default branch in a period, with no exclusions. It is a total over the period and over every pooled repository, a measure of how much the code moved, and never a median or p90 per commit. A commit belongs to the period of its committer date, and each commit counts once. It is a metric of the git history group.
_Avoid_: Churn, code volume, PR size (a different measure, read per merged PR)

**Default branch**:
The branch whose history lines changed is read from: the one `origin/HEAD` points to, otherwise a local `main`, otherwise a local `master`. A repository with none of these has no default branch, and the git history group is unavailable for it. The checked-out branch is never used as a fallback. Only local history is read, so it is as fresh as the last fetch.
_Avoid_: Main branch, trunk, current branch

**Commits**:
The number of commits that landed on a repository's default branch in a period, pooled over every selected repository and never broken down by author. A commit belongs to the period of its committer date, and each commit counts once. Merge commits are not counted. It is a metric of the git history group.
_Avoid_: Commit frequency, activity, contributions

**Revert commit**:
A commit on a repository's default branch that undoes an earlier one, recognised by a subject that starts with `Revert "`, which is what `git revert` and the GitHub Revert button write. A revert of a revert is a revert commit too. Merge commits are never revert commits.
_Avoid_: Rollback, undo commit

**Revert rate**:
The share of the commits of a period that are revert commits: the number of revert commits divided by **Commits**, as a percentage, pooled over every selected repository. A commit belongs to the period of its committer date. A period or range with no commits has no revert rate, which is not the same as 0 %, and it is left out of the **trend**. There is no minimum number of commits, so a quiet period can show a high rate; the revert count and the commit count are shown with it. It is a metric of the git history group with one statistic, the rate, and no daily rate.
_Avoid_: Rollback rate, revert count, revert share

**Total lines**:
The number of lines in the files tracked on a repository's **default branch** at the end of a period, pooled over every selected repository. Every line of every text file counts, including blank lines and comments, with no exclusions, and a binary file counts as 0. Files that git does not track, such as ignored ones, never count. It is a size at a moment and not a sum over the period, so a period without commits keeps the previous value and the period in progress shows today's. Lines count from the moment they land on the default branch, by the committer date of the commit that brought them there, a merge commit included. A period that ends before the first commit of every selected repository has no value, and a repository that starts later adds 0 until then. A **range** only limits which periods are shown: every value includes all earlier history. The value of a whole range is the size at its end, shown with the net change over the range. It has no daily rate, and neither direction of its **trend** is good or bad. It is a metric of the git history group.
_Avoid_: Lines of code, LOC, code size, lines changed (a different measure, how much the code moved)

**Lines added**:
The added part of lines changed.
_Avoid_: Insertions

**Lines deleted**:
The deleted part of lines changed.
_Avoid_: Removals

**Daily rate**:
Lines changed or commits divided by the number of days of a period or range, so that periods of different length can be compared. A day is a working day when a work schedule is set, and a calendar day otherwise, and days without commits count. Only the days inside the range and up to today are counted, so a partial period still has a comparable rate. It is pooled over every selected repository, and the daily rate of a whole range is its total divided by all its days, never an average of the periods' rates. It applies to lines added and lines deleted as well. It is a statistic of lines changed and of commits, next to the total.
_Avoid_: Velocity, productivity, throughput, average per day

**Comments**:
The number of comments by people on a merged PR, leaving out bots and **agents** unless **Include agents** is on: issue comments, inline review comments and non-empty review bodies, including the author's replies. The number of comments in a period is the sum over the merged PRs of that period.
_Avoid_: Discussion size

**Reviewers**:
The number of distinct human reviewers of a merged PR. A person who was asked to review but never responded does not count.
_Avoid_: Participants

**Commented PRs**:
The share of the merged PRs of a period that have at least one human response: a comment or a review by a **human reviewer**. The author's own comments and bots do not count, so a PR with only those is not commented. It is the number of commented merged PRs divided by all merged PRs of the period, and it does not depend on the work schedule beyond the period a PR belongs to. A **low sample** period is flagged and left out of its **trend**. It is read from the same comments as **Comments**, so it has the same limit on how many of them are read. The dashboard shows it as a panel under Comments, not as a metric of its own.
_Avoid_: Review coverage, reviewed PRs, comment rate

**Agent PR**:
A **merged PR** that an **agent** worked on. **Include co-authored**, the default, counts a PR that an agent opened or that has at least one commit with an agent as author or co-author. **Only author** counts just the PRs that an agent account opened. Descriptions and branch names are never read.
_Avoid_: AI PR, assisted PR, bot PR

**Agent PR share**:
The share of the merged PRs of a period that are **agent PRs**. It is the number of agent PRs divided by the merged PRs that can be judged. A PR from an export without commit authors cannot be judged with **Include co-authored** unless an agent opened it, and is left out of both numbers. A **low sample** period is flagged and left out of its **trend**.
_Avoid_: AI adoption, agent rate, agent count

**Agent commit**:
A commit on a repository's **default branch** that an **agent** worked on. **Include co-authored**, the default, counts a commit that has an agent as author or co-author. **Only author** counts just the commits with an agent as author. A co-author is named by any `Co-authored-by:` line of the commit message, wherever it sits. Merge commits are never agent commits.
_Avoid_: AI commit, bot commit

**Agent commit share**:
The share of the commits of a period that are **agent commits**: the number of agent commits divided by **Commits**, as a percentage, pooled over every selected repository. A period or range with no commits has no share, which is not the same as 0 %. There is no **low sample** rule; the agent commit count and the commit count are shown with it. It is a metric of the git history group with one statistic, the share, and no daily rate. It can differ from **Agent PR share**, which reads the commits of a pull request before they are merged, while a squash merge can drop a co-author.
_Avoid_: AI commit rate, agent commit count

## Reading metrics

**Calendar date**:
The date that a moment falls on in the work schedule time zone, or in UTC without a work schedule. Periods, ranges and today are made of calendar dates. Migration dates are the exception: they are always UTC.
_Avoid_: Local date (without a work schedule it is not local)

**Period**:
A calendar bucket (day, ISO week, month, year or **sprint**) that a merged PR belongs to by the calendar date of its merge. When a work schedule is set, there are no day periods for non-working days: a PR merged on one belongs to the closest working day before it, or to the first working day of the range when the range has none before it. Weeks, months and years are not affected.
_Avoid_: Interval, window

**Partial period**:
A period whose numbers cover only some of its days, because the **range** cuts it off or because a **migration gap** falls in it. It keeps its values, unless a migration gap covers every day of it that is inside the range. The value of the whole range is partial only because of a migration gap.
_Avoid_: Incomplete period, truncated period

**Sprint**:
A **period** of a fixed length that repeats back to back. The user gives the first and last day of any one sprint, past, current or future, and every other sprint follows from it. One sprint cadence applies to every pooled repository.
_Avoid_: Iteration, cycle

**Range**:
The span of calendar dates, from a first day to a last day inclusive, that the dashboard analyses. A range can be chosen as whole calendar years, in which case a current year that has not ended runs only to today.
_Avoid_: Window, date filter

**Zoom**:
Narrowing the **range** by selecting two or more periods of a metric's chart, by dragging across them or with the keyboard. The new range covers the whole selected periods, and a finer **period** is used when the selection has too few of the current one for a **trend**. **Zoom out** undoes one zoom, returning the range and period from before it. **Keep this range** forgets every zoom made so far: the range and period stay as they are, with nothing to zoom out to.
_Avoid_: Drill-down, magnify

**Low sample**:
A period with fewer than 5 merged PRs. Its median is shown but flagged, and its p90 is not shown, because with so few PRs the p90 is just the largest one.
_Avoid_: Insufficient data, small n

**Single value**:
One statistic computed over the whole selected range instead of per period.
_Avoid_: Summary, total (unless it is a count)

**Median**:
The middle value of a set of merged PRs. It is the default statistic for every per-PR measure.
_Avoid_: Average, mean

**P90**:
The value that 90% of merged PRs stay at or below. It shows the slow tail that the median hides.
_Avoid_: Worst case, maximum

**Distribution**:
How the merged PRs of the whole range spread across fixed bins of a per-PR measure, as the number of PRs in each bin. It shows the real shape of the measure, which for review durations is skewed towards a long tail, and no curve is fitted to it.
_Avoid_: Normal distribution, bell curve, histogram (for the concept)

**Weekly heatmap**:
The merged PRs of the whole range counted by the weekday and clock hour of one moment in their life, either their merge or their ready for review, read in the calendar's time zone. Each cell is a total over the range, never an average per week, and it is pooled over every selected repository. When a work schedule is set, only working days and the clock hours that overlap the working hours are shown. A PR whose moment falls outside the working hours or on a **holiday** is left out and counted as outside working hours, and it is never moved to the nearest working time. With **outside hours**, all seven days are shown, and the PRs left out are those whose moment falls inside the working hours of a working day. Without a work schedule, all seven days and 24 hours are shown in UTC. It belongs to PRs merged and to no other metric.
_Avoid_: Punch card, activity heatmap

**Review time map**:
The merged PRs placed one by one by their review waiting time and their review completion time. A PR with no human response is placed apart, by its review waiting time alone. It belongs to total review time and to no other metric.
_Avoid_: Review map, pickup map, scatter plot, quadrant chart

**Review time by size**:
The merged PRs of the whole range grouped into fixed bins of **PR size** (under 50, 50–199, 200–499, 500–999, and 1000 lines or more), with the **median** and **p90** of **review waiting time** and **total review time** in each. It is pooled over every selected repository. A PR with no human response counts, with its merge as the first response. A bin with fewer than 5 merged PRs is a **low sample**, as a period is. It belongs to PR size and to no other metric.
_Avoid_: Size distribution (a **distribution** counts PRs, this compares their durations), size correlation, size buckets

**Weekday breakdown**:
One measure of the whole **range** split by day of the week, to show whether some weekdays differ from others. A merged PR belongs to the weekday it became **ready for review**, although the range still picks PRs by merge date, and a commit belongs to the weekday of its committer date. **Review waiting time**, **total review time** and **Comments** show the **median** and **p90** of each weekday's PRs, and a weekday with fewer than 5 is a **low sample**, as a period is. **Lines changed** and **Commits** show each weekday's **daily rate**, its total divided by the number of those weekdays in the range, days without commits included, with no low sample rule. When a work schedule is set, only working weekdays are shown, **holidays** are left out, and what falls on a non-working day is left out and counted apart, never moved to another day. Unlike the **weekly heatmap**, the clock hour does not matter. Without a work schedule, all seven days are shown in UTC.
_Avoid_: Weekly heatmap (that counts PRs by weekday and hour), day of week statistics, weekday period (a weekday is not a **period** and has no **trend**)

**Repository breakdown**:
A metric split into the part that each selected repository contributes, so that the parts of a **period** add up to its pooled value. It exists only for counts, totals, sizes and **daily rates**: **PRs merged**, **Commits**, **Lines changed**, **lines added**, **lines deleted** and **Total lines**. Medians, p90s and shares have none. A **migration**'s former and current repositories count as one. The dashboard names at most 7 repositories and puts the rest together as **Other**: the named ones are those with the most **PRs merged**, or **Commits** for git history, in the range.
_Avoid_: Distribution (that counts PRs across bins of a measure), repository comparison

**Trend**:
The direction of a metric across the usable periods of the range, read on its headline statistic (the median, or the total for PRs merged): the median of its first periods against the median of its last periods. Each end is a third of the usable periods, at most 10 days, 8 weeks, 3 months or 2 years, so a trend needs at least 6 usable periods. A period is usable unless it is in progress or a low sample, or, for a total, partial. **Total lines** is a size and not a total in this sense, so its partial periods are usable. When the first periods are left out, the ends can span more periods than they count.
_Avoid_: Slope

**Trend verdict**:
What a trend says. **Rising** or **falling** when the ends differ by 10% or more and a Mann-Kendall test over the usable periods agrees at 95%; **steady** when they differ by less than 10%; **no clear trend** when the test does not agree; **not enough periods** when there are fewer than 6 usable periods. When the first end is zero there is no percent, and only the test decides. The test is not corrected for checking several metrics at once, and it treats periods as independent.
_Avoid_: Status, result, significance

## Dashboard

**Default port**:
The port the dashboard listens on when the port flag is not given. It is either a number or "random" (any free port at each start), and it is built in as 7437 until the user sets one. A busy port is an error, never a silent fallback. Changing it affects only the next start of the dashboard.
_Avoid_: Stable port, fixed port, preferred port

**Port flag**:
The `--port` option of the dashboard, which always wins over the default port. It takes a number, and 0 means any free port for that run only.
_Avoid_: Override
