export function repositoryPaths(repos: string[] | undefined): string[] {
  return (repos ?? [])
    .flatMap((value) => value.split(','))
    .map((path) => path.trim())
    .filter((path) => path !== '');
}

export function withRepos<T extends object>(request: T, repos: string[] | undefined): T & { repos?: string[] } {
  const paths = repositoryPaths(repos);
  return paths.length === 0 ? request : { ...request, repos: paths };
}
