import type { Query } from '@fluxion/insight/cli';

export function partLabel({ metric }: Query, part?: string): string {
  return part ? `${metric}[${part}]` : metric;
}
