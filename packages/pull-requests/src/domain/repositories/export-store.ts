import { DataError } from '@fluxion/insight';
import type { PullRequestActivity, RepositoryRef } from '#src/domain/source/pull-request-source.ts';

export interface RepositoryExport {
  repository: RepositoryRef;
  until: string;
  pullRequests: PullRequestActivity[];
}

export interface ExportReader {
  load(file: string): Promise<RepositoryExport>;
}

export interface ExportSlot {
  current: RepositoryRef;
  former: RepositoryRef;
  until: string;
  scope: 'host' | 'repository';
}

export interface ExportStore extends ExportReader {
  save(exported: RepositoryExport): Promise<string>;
  recordFile(slot: ExportSlot, file: string): Promise<void>;
  recordNotFound(slot: ExportSlot): Promise<void>;
}

export const NO_EXPORT_READER: ExportReader = {
  load: (file) => Promise.reject(new DataError(`Export ${file} cannot be read here`)),
};
