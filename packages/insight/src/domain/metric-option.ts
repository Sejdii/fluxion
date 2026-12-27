import { UsageError } from '#src/domain/errors.ts';

export interface OptionSpec {
  help: string;
  allowed?: readonly [string, ...string[]];
  selectsVariant?: true;
}

export interface MetricOption<Name extends string = string> extends OptionSpec {
  name: Name;
}

export type MetricOptions = Readonly<Record<string, string | boolean | undefined>>;

export interface DeclaredMetricOption<Name extends string = string> extends MetricOption<Name> {
  acceptedBy: readonly string[];
}

interface OptionOwner<Name extends string = string> {
  id: string;
  options?: readonly MetricOption<Name>[];
}

interface OptionCheck {
  family: readonly OptionOwner[];
  metric: OptionOwner;
  options: MetricOptions | undefined;
}

export function declares(metric: OptionOwner, name: string): boolean {
  return metric.options?.some((option) => option.name === name) ?? false;
}

export function declaredBy<Name extends string>(metrics: readonly OptionOwner<Name>[]): MetricOption<Name>[] {
  const declared = metrics.flatMap((metric) => metric.options ?? []);
  return [...new Map(declared.map((option) => [option.name, option])).values()];
}

function acceptingIds(metrics: readonly OptionOwner[], option: MetricOption): string[] {
  return metrics.filter((metric) => declares(metric, option.name)).map((metric) => metric.id);
}

export class OptionNotAcceptedError extends UsageError {
  constructor(
    readonly option: MetricOption,
    readonly acceptedBy: readonly string[],
  ) {
    super(`Option "${option.name}" works only with ${acceptedBy.join(', ')}`);
  }
}

export function optionNamesOf<Name extends string>(metrics: readonly OptionOwner<Name>[]): Name[] {
  return declaredBy(metrics).map(({ name }) => name);
}

export function describedOptions<Name extends string>(
  metrics: readonly OptionOwner<Name>[],
): DeclaredMetricOption<Name>[] {
  return declaredBy(metrics).map((option) => {
    const acceptedBy = acceptingIds(metrics, option);
    return { ...option, acceptedBy, help: `${acceptedBy.join(', ')} only: ${option.help}` };
  });
}

export function checkOptionValue({ name, allowed }: MetricOption, value: string | boolean): void {
  if (!allowed || allowed.includes(String(value))) return;
  throw new UsageError(`Unknown ${name} "${value}". Allowed: ${allowed.join(', ')}`);
}

export function checkOptions({ family, metric, options = {} }: OptionCheck): void {
  declaredBy(family).forEach((option) => {
    const value = options[option.name];
    if (value === undefined || value === false) return;
    if (!declares(metric, option.name)) throw new OptionNotAcceptedError(option, acceptingIds(family, option));
    checkOptionValue(option, value);
  });
}
