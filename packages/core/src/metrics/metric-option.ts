import { UsageError } from '../errors.js';

export interface MetricOption {
  name: string;
  help: string;
  allowed?: readonly [string, ...string[]];
  selectsVariant?: true;
}

export interface DeclaredMetricOption extends MetricOption {
  acceptedBy: readonly string[];
}

interface OptionOwner {
  id: string;
  options?: readonly MetricOption[];
}

export type MetricOptions = Readonly<Record<string, string | boolean | undefined>>;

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

export function checkOptions({ family, metric, options = {} }: OptionCheck): void {
  declaredBy(family).forEach((option) => {
    const value = options[option.name];
    if (value === undefined || value === false) return;
    if (!declares(metric, option)) throw new OptionNotAcceptedError(option, acceptingIds(family, option));
    checkValue(option, value);
  });
}
