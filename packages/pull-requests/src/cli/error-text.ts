import { MixedHostsError, StaleExportError } from '../domain/index.ts';

export function errorText(error: Error): string | null {
  if (error instanceof MixedHostsError) return error.messageWith('Choose one host with --repos');
  if (error instanceof StaleExportError) return error.messageWith('Run `fluxion migration export` with --force');
  return null;
}
