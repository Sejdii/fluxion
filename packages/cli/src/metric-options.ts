import type { MetricOption, MetricOptions } from '@fluxion/core';

type Given = string | boolean | undefined;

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
