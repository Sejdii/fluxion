import type { OptionNotAcceptedError } from '@fluxion/core';
import type { MetricOption, MetricOptions } from '@fluxion/insight';

function flagOf({ name }: Pick<OptionNotAcceptedError['option'], 'name'>): string {
  return `--${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

export function flagSyntaxOf(option: MetricOption): string {
  return option.allowed ? `${flagOf(option)} <${option.name}>` : flagOf(option);
}

export function refusalText({ option, acceptedBy }: OptionNotAcceptedError): string {
  const ids = acceptedBy.join(', ');
  return `${flagOf(option)} works only with ${option.allowed ? `"${ids}"` : ids}`;
}

export function usageHint(option: MetricOption): string {
  if (!option.allowed) return '';
  const [byDefault, ...others] = option.allowed;
  return ` (use ${flagOf(option)} ${[...others, byDefault].join('|')})`;
}

export function chosenVariant(declared: readonly MetricOption[], options: MetricOptions) {
  const option = declared.find(({ name, selectsVariant }) => selectsVariant && options[name] !== undefined);
  if (!option) return undefined;
  const value = String(options[option.name]);
  return { value, isDefault: value === option.allowed?.[0] };
}
