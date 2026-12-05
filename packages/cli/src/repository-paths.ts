export function repositoryPaths(repos: string[] | undefined): string[] {
  return (repos ?? [])
    .flatMap((value) => value.split(','))
    .map((path) => path.trim())
    .filter((path) => path !== '');
}
