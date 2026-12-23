import { UsageError } from '../errors.js';

export interface MetricOption {
  name: string;
  flag: string;
  help: string;
  allowed?: readonly [string, ...string[]];
  selectsVariant?: true;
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
  formatIds(ids: string): string;
}

function declares(metric: OptionOwner, { name }: MetricOption): boolean {
  return metric.options?.some((option) => option.name === name) ?? false;
}

function declaredBy(metrics: readonly OptionOwner[]): MetricOption[] {
  const declared = metrics.flatMap((metric) => metric.options ?? []);
  return [...new Map(declared.map((option) => [option.name, option])).values()];
}

function acceptingIds(metrics: readonly OptionOwner[], option: MetricOption): string {
  return metrics
    .filter((metric) => declares(metric, option))
    .map((metric) => metric.id)
    .join(', ');
}

export function describedOptions(metrics: readonly OptionOwner[]): MetricOption[] {
  return declaredBy(metrics).map((option) => ({
    ...option,
    help: `${acceptingIds(metrics, option)} only: ${option.help}`,
  }));
}

function checkValue({ name, allowed }: MetricOption, value: string | boolean): void {
  if (!allowed || allowed.includes(String(value))) return;
  throw new UsageError(`Unknown ${name} "${value}". Allowed: ${allowed.join(', ')}`);
}

export function checkOptions({ family, metric, options = {}, formatIds }: OptionCheck): void {
  declaredBy(family).forEach((option) => {
    const value = options[option.name];
    if (value === undefined || value === false) return;
    if (!declares(metric, option)) {
      const [flag] = option.flag.split(' ');
      throw new UsageError(`${flag} works only with ${formatIds(acceptingIds(family, option))}`);
    }
    checkValue(option, value);
  });
}
