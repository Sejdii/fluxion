import type { DateRange } from '@fluxion/insight';
import type { Panel } from '@fluxion/insight';
import { locationName } from '#src/domain/repositories/location.ts';
import type { RepositoryRef } from '#src/domain/source/pull-request-source.ts';

export interface DamagedEntries {
  repository: string;
  months: string[];
}

export interface DamagedEntriesPanel extends Panel {
  kind: 'damaged-entries';
  damaged: DamagedEntries[];
}

function monthOf({ since }: DateRange): string {
  return since.slice(0, 7);
}

export class DamagedEntryLog {
  private readonly monthsByRepository = new Map<string, Set<string>>();

  record(location: RepositoryRef, days: DateRange): void {
    const repository = locationName(location);
    const months = this.monthsByRepository.get(repository) ?? new Set<string>();
    this.monthsByRepository.set(repository, months.add(monthOf(days)));
  }

  take(): DamagedEntries[] {
    const reports = [...this.monthsByRepository].map(([repository, months]) => ({
      repository,
      months: [...months].sort(),
    }));
    this.monthsByRepository.clear();
    return reports;
  }
}

export function damagedEntriesWarning({ repository, months }: DamagedEntries): string {
  const many = months.length > 1;
  return (
    `${months.length} cached ${many ? 'months' : 'month'} of ${repository} (${months.join(', ')}) ` +
    `could not be read and ${many ? 'were' : 'was'} fetched again from GitHub. ` +
    `${many ? 'The files were' : 'The file was'} replaced.`
  );
}
