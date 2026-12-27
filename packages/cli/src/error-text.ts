import { NoSprintError, OptionNotAcceptedError, ReversedRangeError } from '@fluxion/insight';
import { refusalText, type ProductCli } from '@fluxion/insight/cli';
import { PortBusyError } from '@fluxion/server';

export function errorText(error: Error, products: readonly ProductCli[]): string {
  if (error instanceof OptionNotAcceptedError) return refusalText(error);
  if (error instanceof ReversedRangeError) return `--since ${error.firstDay} is after --until ${error.lastDay}`;
  if (error instanceof NoSprintError) return 'No sprint is set. Run fluxion sprint set <start> <end> first';
  if (error instanceof PortBusyError)
    return `${error.message}. Use --port 0 for any free port this time, or run fluxion port default random`;
  return products.map((product) => product.errorText(error)).find((text) => text !== null) ?? error.message;
}
