# Modules are products, each hexagonal inside

Packages were horizontal layers (core, adapters, command line, server, web), while the two things Fluxion does, pull request metrics and git history metrics, were mixed inside each layer. Neither could be shipped on its own, a change to one spread across several packages, shared code depended on pull request types, and a further product such as DORA would have had to be threaded through every layer. We slice vertically instead: a module is a product, something that could be sold or run on its own, or it is shared by products, and the shells plug the products together.

```
shells     cli (wiring)        server (HTTP host)        web (frame)
                      each product plugs into all three
products         pull-requests                git-history
                           never import each other
shared       insight · workspace · people · github · chart
```

#306 moved the code here in steps and removed `core` and `adapters`.

## Modules

- `pull-requests`: pull request metrics, explain, count, the local cache, auto-save, export, migration, reading GitHub and the reasons the group is unavailable.
- `git-history`: lines changed, commits, revert rate, agent commit share, reading git history and the reasons the group is unavailable.
- `insight`: periods, ranges, calendar dates, the work schedule, the sprint, statistics, the trend, the result of a metric group, metric options and the dashboard use case over any metric group. Its names and types never mention pull requests or commits.
- `workspace`: repository discovery and selection, the settings file and the default port.
- `people`: who a login or commit email is. Today only the agent list.
- `github`: access to `gh` and its transport, with no pull request knowledge.
- `chart`: the chart, with a single public entry.
- `cli`, `server` and `web`: the shells. `cli` is the composition root.

The `test-git` package is not a module: it is test support, which tests may import and production code never does.

A product is one package with `domain` (use cases and ports), `adapters`, `cli`, `http` and `web` parts, each a separate entry point. `insight`, `workspace` and `people` follow the same layout where they have outgoing adapters. `insight` also has an `http` part with what every module's routes share (reading a query, running a job and answering an error) and the routes of its own settings, the sprint and the holiday places. `people` has an `http` part with the agent list routes. `insight` also has a `web` part with types only: what the dashboard frame and a product's `web` part say to each other. Behaviour of the frame that a product needs, such as drawing a side drawer or wording a trend, is passed to the product by `web`. A product's `web` part holds its drawers, its styles, its requests and the state only it needs. `server` keeps the routes that work for any metric group and hosts the ones each product and shared module provides, so it does not depend on `people` and a new setting does not change it. Each product declares only its own ports, contributes its own commands, HTTP routes and dashboard drawers, and owns everything only it needs. All the dashboard knows about a product is the metric group interface in `insight`, as ADR-0014 describes; `cli` passes the list of them to the dashboard. The web still picks a drawer by panel or view kind, never by group or metric (ADR-0017, ADR-0019). A field that only one product fills is not part of the shared result: it is a panel or metric panel typed by that product (ADR-0017). The one exception is a flag that says why a shared row is partial: it may live in `Coverage`, even when one product fills it, as `migrationGap` does.

## Dependencies

- Shells may import products and shared modules. No product or shared module imports a shell, and `cli` is the only shell that imports another.
- Products may import shared modules and never each other. `git-history` never reaches `github`, directly or indirectly.
- Shared modules never import a product. The `domain` part of `insight` imports no other module.
- A product's `domain` part may import `insight`, `workspace` and `people`. It never imports Node built-ins or its own adapters.
- Only the adapters of `insight`, `workspace` and `people` use the settings file. A product reaches a setting of its own, such as auto-save, through `workspace`.
- A product's `web` part imports only types from `domain` parts, plus `insight` types and `chart`, so ADR-0001 still holds.
- The `web` shell is the only one that imports the `web` part of a product, through its single entry, to wire it in. Only those parts of a product import `chart`.

The dependency rules in the gate fail on a crossed boundary.

## Earlier decisions

Each module declares and implements the use cases of its own domain, under the rule of ADR-0021. Incoming adapters include the `cli`, `http` and `web` parts of a product.

The single folder of metric definitions in ADR-0019 becomes one folder per product, in its `domain` part. The lint rule applies to each: a metric id is not used by name outside the folder that defines it, whether by the same product, another module or a shell. Where this or another earlier decision says core, read the `domain` part of the module concerned.

We rejected keeping the layers, which hides the products and lets coupling between them go unnoticed. The cost is more packages, and a feature of one product still touches several folders, though inside one package.
