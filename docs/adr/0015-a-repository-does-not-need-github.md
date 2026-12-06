# A repository does not need GitHub

Finding a git repository and knowing its GitHub identity are separate steps. Discovery always yields a path and a display name: `host/owner/name` read from the remote URL when there is one, the folder name otherwise. The GitHub identity (`host/owner/name` as `gh` knows it) is optional and resolved only when `gh` is available and its hosts include the remote's host. Only the pull request group needs it. A repository with a GitLab remote, a Bitbucket remote or no remote is a valid repository for git-based groups, and the pull request group reports why it is unavailable for it.

Startup no longer runs `gh`. Before this, the dashboard could not open for any repository whose remote host `gh` did not know, or on a machine without `gh`, because discovery threw `has no GitHub remote`.

We rejected keeping GitHub identity as the identity of every repository because git-based metrics read only local history, so tying them to a host would hide them from users who could use them. This also narrows what the glossary calls a **Host**: it is the host of a GitHub identity, and a repository can have none.
