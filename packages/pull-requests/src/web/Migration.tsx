import type { MigrationFacts } from '@fluxion/pull-requests';

export function migrationStatus({ repositories }: MigrationFacts): string | null {
  return repositories.length > 0 ? `migration applied: ${repositories.join(', ')}` : null;
}

export function MigrationNotice({ migration }: { migration: MigrationFacts }) {
  const { treatedAsNew, notFound } = migration;
  if (treatedAsNew.length === 0 && notFound.length === 0) return null;
  return (
    <div className="notice" role="note">
      {treatedAsNew.length > 0 ? (
        <p>Treated as new, because not found on any former host: {treatedAsNew.join(', ')}</p>
      ) : null}
      {notFound.length > 0 ? <p>Former repositories not found: {notFound.join(', ')}</p> : null}
    </div>
  );
}
