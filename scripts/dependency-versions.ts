const SECTIONS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'] as const;

export type Manifest = { path: string } & Partial<Record<(typeof SECTIONS)[number], Record<string, string>>>;

export function checkDependencyVersions(manifests: Manifest[]): string[] {
  return manifests.flatMap((manifest) =>
    SECTIONS.flatMap((section) => Object.entries(manifest[section] ?? {}))
      .filter(([, version]) => version !== 'catalog:' && !version.startsWith('workspace:'))
      .map(([name, version]) => `${manifest.path}: ${name} declares "${version}" instead of "catalog:"`),
  );
}
