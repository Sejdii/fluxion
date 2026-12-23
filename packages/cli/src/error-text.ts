import {
  MixedHostsError,
  NoSprintError,
  OptionNotAcceptedError,
  ReversedRangeError,
  StaleExportError,
} from '@fluxion/core';
import { refusalText } from './metric-options.js';

export function errorText(error: Error): string {
  if (error instanceof OptionNotAcceptedError) return refusalText(error);
  if (error instanceof ReversedRangeError) return `--since ${error.firstDay} is after --until ${error.lastDay}`;
  if (error instanceof MixedHostsError) return error.messageWith('Choose one host with --repos');
  if (error instanceof StaleExportError) return error.messageWith('Run `fluxion migration export` with --force');
  if (error instanceof NoSprintError) return 'No sprint is set. Run fluxion sprint set <start> <end> first';
  return error.message;
}
