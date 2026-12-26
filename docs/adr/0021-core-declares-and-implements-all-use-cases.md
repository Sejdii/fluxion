# Core declares and implements all use cases

The dashboard server declared the application's use cases and the command line implemented them, while the command line itself reached the core through a second list of its own. A change to application behaviour had to be made inside an adapter and could differ between the two. Core now declares and implements every use case, with one interface and one factory per domain: metrics, the dashboard, the local cache, the sprint, the agent list, the dashboard port and history export. Incoming adapters only call these interfaces; a consumer that needs part of one takes a `Pick` of it. The composition root, in the command line, is the only place that calls the factories, and lint stops the server and the command files from importing them.

The cache of fetched pull request activity is shared by the dashboard refresh and by turning auto-save on, so the composition root creates it once and passes it to both factories. Neither use case calls the other. The values the dashboard starts with are read once, before the server starts, and a request overrides them inside the core.

We rejected one application-wide list of use cases and one factory returning every domain, because every consumer and every wiring would then depend on operations it never uses.

Superseded in part by ADR-0022: use cases live in the module of their domain, not in one core. The rule that incoming adapters only call them stays.
