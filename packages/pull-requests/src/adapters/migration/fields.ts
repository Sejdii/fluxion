import { UsageError } from '@fluxion/insight';
import { parseLocationName } from '../../domain/repositories/location.js';
import type { RepositoryRef } from '../../domain/source/pull-request-source.js';

export type Mapping = Record<string, unknown>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const OWNER_AND_NAME = /^[^/\s]+\/[^/\s]+$/;

export function invalid(where: string, problem: string): UsageError {
  return new UsageError(`${where}: ${problem}`);
}

export function mappingOf(value: unknown, where: string, allowedKeys: string[]): Mapping {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid(where, 'must be a mapping');
  const unknown = Object.keys(value).find((key) => !allowedKeys.includes(key));
  if (unknown !== undefined) throw invalid(where, `unknown key "${unknown}"`);
  return value as Mapping;
}

export function listOf(mapping: Mapping, key: string, where: string): unknown[] {
  const value = mapping[key];
  if (!Array.isArray(value)) throw invalid(where, `"${key}" must be a list`);
  return value;
}

function isRealDate(text: string): boolean {
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(text);
}

export function dateOf(mapping: Mapping, key: string, where: string): string {
  const value = mapping[key];
  if (typeof value !== 'string' || !DATE.test(value) || !isRealDate(value))
    throw invalid(where, `"${key}" must be a date as YYYY-MM-DD`);
  return value;
}

export function hostOf(mapping: Mapping, where: string): string {
  const value = mapping['host'];
  if (typeof value !== 'string' || value.trim() === '' || value.includes('/'))
    throw invalid(where, '"host" must be a hostname');
  return value;
}

export function repositoryOf(mapping: Mapping, where: string): RepositoryRef {
  const value = mapping['repository'];
  const repository = typeof value === 'string' ? parseLocationName(value) : undefined;
  if (!repository) throw invalid(where, '"repository" must be host/owner/name');
  return repository;
}

export function fileOf(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw invalid(where, 'must be a file path');
  return value;
}

export function nameOf(value: unknown, where: string): string {
  if (typeof value !== 'string' || !OWNER_AND_NAME.test(value))
    throw invalid(where, `"${String(value)}" must be owner/name`);
  return value;
}

export function filesOf(value: unknown, where: string): Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid(where, 'must be a mapping');
  return Object.fromEntries(
    Object.entries(value).map(([name, file]) => [nameOf(name, where), fileOf(file, `${where}, ${name}`)]),
  );
}
