# The domain has no null

One `null` stood for many different facts in the domain parts: a value that can't be calculated, something that was not found, a deleted account, a pull request that is not merged, a response that has not happened. A reader had to work out which one was meant at each use. A domain part now uses `null` neither as a type nor as a value, and lint rejects both. A value that is just absent is `undefined` or an optional field. An absence that means something has a named type, such as the deleted account among the actors.

`null` is still allowed in adapters, incoming adapters, the web and tests, because their platforms produce it. An adapter translates it at the boundary, in both directions for saved files, whose formats did not change: an export of a repository whose host no longer answers can't be fetched again. The price is that in the dashboard API and in `--json` output a key without a value is left out.

We rejected banning `undefined` with it, which would have left no way to say that a value is absent, and banning `null` everywhere, which would have fought the GitHub API, JSON and the DOM.
