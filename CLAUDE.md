## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues (Sejdii/fluxion) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Branch convention

- Features: `feature/TICKET_NR-description`, for example `feature/154-register-metric-groups`.
- Bugs: `bugfix/TICKET_NR-description`.
- Prototypes: `prototype/TICKET_NR-description`.

`TICKET_NR` is the GitHub issue number. Leave it out when there is no issue for the work.

## Before committing

Run `pnpm lint` after finishing each module, not only at the end.

After finishing work and before every commit, run `pnpm gate` and make it pass. It runs typecheck, lint, format, dependency-cruiser, secretlint, the unit tests with coverage, the web build and the Playwright e2e tests. It runs in stages (declared in `gate.yml`) and reports every failure within a stage; a failed stage skips the later ones. When it fails, read the logs in `.gate-logs/` and fix the cause. Never commit or open a PR on a red gate.
