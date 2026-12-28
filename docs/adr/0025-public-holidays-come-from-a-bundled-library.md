# Public holidays come from a bundled library

A country's public holidays are read from the `date-holidays` package, installed with Fluxion, behind a port that the `insight` domain declares. We rejected the Nager.Date API: its terms require sponsorship for commercial use, it has no data for some countries, including India, Israel and the United Arab Emirates, and a query would then fail or change when the service is unreachable. The price is that a dependency upgrade can correct holidays, so past numbers can shift slightly. The data is CC BY-SA 4.0, is used unmodified and is credited in the README.

How a holiday counts is a separate decision, in [ADR-0024](0024-a-holiday-is-a-non-working-day-everywhere.md).
