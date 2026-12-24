# The agent list decides who counts as a human reviewer

A human reviewer used to be any account that GitHub does not mark as a bot, so an agent with an ordinary user account ended review waiting time and inflated comments and reviewers, while the same agent with a bot account did not. Accounts on the agent list, bot or user, are now never human reviewers, unless the Include agents metric option is on. The one rule applies to review waiting time, review completion time, the review time map, comments, reviewers, commented PRs and `explain`, and an agent's replies on its own pull request are not comments.

This changes historical numbers wherever an agent with a user account has commented or reviewed. The rule is applied when a metric is computed, not when activity is stored (ADR-0002), so the local cache and exports give the new numbers without fetching again. The agent list therefore no longer matters only to the agent metrics: editing it changes who counts as human everywhere.

We rejected relying on the bot flag alone, which depends on the kind of account an agent happens to use, and a second list of agent reviewers, which would have to be kept in step with the first.
