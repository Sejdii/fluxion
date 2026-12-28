import { DataError } from '@fluxion/insight';
import { displayName } from '#src/domain/source/pull-request-source.ts';
import type { ExportSlot, ExportStore, RepositoryExport } from '#src/domain/repositories/export-store.ts';
import type { FormerHost, FormerRepository, Migration } from '#src/domain/repositories/migration.ts';
import { locationName, sameText } from '#src/domain/repositories/location.ts';

interface Recorded {
  slot: ExportSlot;
  file: string | null;
}

interface Declared {
  scope: ExportSlot['scope'];
  current: string;
  former: string;
  until: string;
}

function isRecordOf({ slot }: Recorded, { scope, current, former, until }: Declared): boolean {
  if (slot.until !== until) return false;
  const nameOf = (location: ExportSlot['current']) => (scope === 'host' ? location.host : locationName(location));
  return sameText(current, nameOf(slot.current)) && sameText(former, nameOf(slot.former));
}

function withHostRecord(former: FormerHost, { slot, file }: Recorded): FormerHost {
  const name = displayName(slot.current);
  const notFound = (former.notFound ?? []).filter((one) => !sameText(one, name));
  if (file === null) return { ...former, notFound: [...notFound, name] };
  return { ...former, notFound, files: { ...former.files, [name]: file } };
}

function withRepositoryRecord(former: FormerRepository, { file }: Recorded): FormerRepository {
  return file === null ? former : { ...former, file };
}

export class InMemoryExportStore implements ExportStore {
  private readonly files = new Map<string, RepositoryExport>();
  private readonly records: Recorded[] = [];
  private saveFailure: Error | null = null;

  failSavesWith(error: Error | null): void {
    this.saveFailure = error;
  }

  put(file: string, exported: RepositoryExport): void {
    this.files.set(file, exported);
  }

  load(file: string): Promise<RepositoryExport> {
    const found = this.files.get(file);
    return found ? Promise.resolve(found) : Promise.reject(new DataError(`Export ${file} was not found`));
  }

  save(exported: RepositoryExport): Promise<string> {
    if (this.saveFailure) return Promise.reject(this.saveFailure);
    const { host, owner, name } = exported.repository;
    const file = `exports/${host}/${owner}/${name}.json`.toLowerCase();
    this.files.set(file, exported);
    return Promise.resolve(file);
  }

  recordFile(slot: ExportSlot, file: string): Promise<void> {
    this.records.push({ slot, file });
    return Promise.resolve();
  }

  recordNotFound(slot: ExportSlot): Promise<void> {
    this.records.push({ slot, file: null });
    return Promise.resolve();
  }

  declared(migrations: Migration[]): Migration[] {
    return migrations.map((migration) => this.withRecords(migration));
  }

  private recordsOf(declared: Declared): Recorded[] {
    return this.records.filter((record) => isRecordOf(record, declared));
  }

  private withRecords(migration: Migration): Migration {
    if (!migration.former) return migration;
    if ('host' in migration) {
      const slotOf = (one: FormerHost): Declared => ({
        scope: 'host',
        current: migration.host,
        former: one.host,
        until: one.until,
      });
      return {
        ...migration,
        former: migration.former.map((one) => this.recordsOf(slotOf(one)).reduce(withHostRecord, one)),
      };
    }
    const current = locationName(migration.repository);
    const slotOf = (one: FormerRepository): Declared => ({
      scope: 'repository',
      current,
      former: locationName(one.repository),
      until: one.until,
    });
    return {
      ...migration,
      former: migration.former.map((one) => this.recordsOf(slotOf(one)).reduce(withRepositoryRecord, one)),
    };
  }
}
