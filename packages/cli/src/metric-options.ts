import type { MetricOption, MetricOptions, OptionNotAcceptedError } from '@fluxion/core';

type Given = string | boolean | undefined;

function flagOf({ name }: MetricOption): string {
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

export function givenOptions(declared: readonly MetricOption[], read: (option: MetricOption) => Given): MetricOptions {
  const given = declared.map((option) => [option.name, read(option)] as const);
  return Object.fromEntries(given.filter(([, value]) => value !== undefined));
}

export function chosenVariant(declared: readonly MetricOption[], options: MetricOptions) {
  const option = declared.find(({ name, selectsVariant }) => selectsVariant && options[name] !== undefined);
  if (!option) return undefined;
  const value = String(options[option.name]);
  return { value, isDefault: value === option.allowed?.[0] };
}
