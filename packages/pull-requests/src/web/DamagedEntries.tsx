import type { DamagedEntries } from '@fluxion/pull-requests';
import { useState } from 'react';

function damagedEntriesText({ repository, months }: DamagedEntries): string {
  const many = months.length > 1;
  return (
    `${months.length} cached ${many ? 'months' : 'month'} of ${repository} (${months.join(', ')}) ` +
    `could not be read and ${many ? 'were' : 'was'} fetched again from GitHub. ` +
    `${many ? 'The files were' : 'The file was'} replaced.`
  );
}

export function DamagedEntriesNotice({ damaged }: { damaged: DamagedEntries[] }) {
  const [dismissed, setDismissed] = useState<DamagedEntries[] | null>(null);
  if (dismissed === damaged) return null;
  return (
    <div className="notice notice-warning" role="note" aria-label="Damaged cache files">
      {damaged.map((entries) => (
        <p key={entries.repository}>{damagedEntriesText(entries)}</p>
      ))}
      <button className="link-button" onClick={() => setDismissed(damaged)}>
        Dismiss
      </button>
    </div>
  );
}
