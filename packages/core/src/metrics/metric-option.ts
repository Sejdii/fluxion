import { UsageError } from '../errors.js';
import { LINE_PARTS } from './lines-changed.js';

interface OptionSpec {
  help: string;
  allowed?: readonly [string, ...string[]];
  selectsVariant?: true;
}

const CATALOGUE = {
  onlyAuthor: { help: 'count just the pull requests an agent account opened' },
  includeAgents: { help: 'count the accounts on the agent list as human reviewers' },
  part: {
    help: 'which lines are the headline, changed (added plus deleted), added or deleted (default: changed)',
    allowed: LINE_PARTS,
    selectsVariant: true,
  },
} as const satisfies Record<string, OptionSpec>;

export type MetricOptionName = keyof typeof CATALOGUE;

type ValueOf<Spec> = Spec extends { allowed: readonly (infer Value)[] } ? Value : boolean;

export type MetricOptions = {
  readonly [Name in MetricOptionName]?: ValueOf<(typeof CATALOGUE)[Name]>;
};

export type OptionSelection = {
  [Name in MetricOptionName]: { option: Name; value: NonNullable<MetricOptions[Name]> };
}[MetricOptionName];

export interface MetricOption extends OptionSpec {
  name: MetricOptionName;
}

export function metricOption(name: MetricOptionName, help?: string): MetricOption {
  const spec: OptionSpec = CATALOGUE[name];
  return { ...spec, name, help: help ?? spec.help };
}

export interface DeclaredMetricOption extends MetricOption {
  acceptedBy: readonly string[];
}

interface OptionOwner {
  id: string;
  options?: readonly MetricOption[];
}

interface OptionCheck {
  family: readonly OptionOwner[];
  metric: OptionOwner;
  options: MetricOptions | undefined;
}

function declares(metric: OptionOwner, { name }: MetricOption): boolean {
  return metric.options?.some((option) => option.name === name) ?? false;
}

function declaredBy(metrics: readonly OptionOwner[]): MetricOption[] {
  const declared = metrics.flatMap((metric) => metric.options ?? []);
  return [...new Map(declared.map((option) => [option.name, option])).values()];
}

function acceptingIds(metrics: readonly OptionOwner[], option: MetricOption): string[] {
  return metrics.filter((metric) => declares(metric, option)).map((metric) => metric.id);
}

export class OptionNotAcceptedError extends UsageError {
  constructor(
    readonly option: MetricOption,
    readonly acceptedBy: readonly string[],
  ) {
    super(`Option "${option.name}" works only with ${acceptedBy.join(', ')}`);
  }
}

export function describedOptions(metrics: readonly OptionOwner[]): DeclaredMetricOption[] {
  return declaredBy(metrics).map((option) => {
    const acceptedBy = acceptingIds(metrics, option);
    return { ...option, acceptedBy, help: `${acceptedBy.join(', ')} only: ${option.help}` };
  });
}

function checkValue({ name, allowed }: MetricOption, value: string | boolean): void {
  if (!allowed || allowed.includes(String(value))) return;
  throw new UsageError(`Unknown ${name} "${value}". Allowed: ${allowed.join(', ')}`);
}

type RawOption = string | boolean | undefined;

function givenValue(option: MetricOption, raw: RawOption): RawOption {
  if (!option.allowed) return raw === true || raw === 'true' ? true : undefined;
  if (raw !== undefined) checkValue(option, raw);
  return raw;
}

export function metricOptionsFrom(read: (option: MetricOption) => RawOption): MetricOptions {
  const names = Object.keys(CATALOGUE) as MetricOptionName[];
  const given = names.map((name) => {
    const option = metricOption(name);
    return [name, givenValue(option, read(option))] as const;
  });
  return Object.fromEntries(given.filter(([, value]) => value !== undefined));
}

export function checkOptions({ family, metric, options = {} }: OptionCheck): void {
  declaredBy(family).forEach((option) => {
    const value = options[option.name];
    if (value === undefined || value === false) return;
    if (!declares(metric, option)) throw new OptionNotAcceptedError(option, acceptingIds(family, option));
    checkValue(option, value);
  });
}
