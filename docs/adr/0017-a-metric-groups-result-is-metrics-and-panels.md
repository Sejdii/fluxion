# A metric group's result is metrics and panels

Follows ADR-0014 (metric groups are registered and load lazily). Every metric group returns the same shape of result: its metrics and its panels. A panel is an extra part of the result, such as a distribution or a weekly heatmap, and it has a kind. The dashboard draws the metrics and then each panel by its kind, so it never needs to know which group produced them. A new group adds no group-specific drawing code in the web, and a new kind of panel is drawn once for every group that returns it.

We rejected a registry of group views in the web: it would put a group id in every layer again, the coupling ADR-0014 removed for the picker. We rejected a per-group union that the web switches on: every new group would widen the union and add a branch to the switch, and the compiler would force the change through the web.
