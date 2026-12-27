import {
  type DeclaredMetricOption as AnyDeclaredMetricOption,
  type MetricOption as AnyMetricOption,
  type OptionSpec,
} from '@fluxion/insight';

const CATALOGUE = {
  onlyAuthor: { help: 'count just the pull requests an agent account opened' },
  includeAgents: { help: 'count the accounts on the agent list as human reviewers' },
} as const satisfies Record<string, OptionSpec>;

export type MetricOptionName = keyof typeof CATALOGUE;

type ValueOf<Spec> = Spec extends { allowed: readonly (infer Value)[] } ? Value : boolean;

export type MetricOptions = {
  readonly [Name in MetricOptionName]?: ValueOf<(typeof CATALOGUE)[Name]>;
};

export type OptionSelection = {
  [Name in MetricOptionName]: { option: Name; value: NonNullable<MetricOptions[Name]> };
}[MetricOptionName];

export type MetricOption = AnyMetricOption<MetricOptionName>;

export type DeclaredMetricOption = AnyDeclaredMetricOption<MetricOptionName>;

export function metricOption(name: MetricOptionName, help?: string): MetricOption {
  const spec: OptionSpec = CATALOGUE[name];
  return { ...spec, name, help: help ?? spec.help };
}

type RawOption = string | boolean | undefined;

function metricOptionsFrom(read: (option: MetricOption) => RawOption): MetricOptions {
  const names = Object.keys(CATALOGUE) as MetricOptionName[];
  const given = names.map((name) => [name, read(metricOption(name))] as const);
  return Object.fromEntries(given.filter(([, value]) => value !== undefined));
}

export function knownOptions(options: Readonly<Record<string, string | boolean | undefined>> = {}): MetricOptions {
  return metricOptionsFrom(({ name }) => options[name]);
}
