export interface Rule {
  name: string;
  comment?: string;
}

export interface Violation {
  rule: { name: string };
  from: string;
  to: string;
  cycle?: { name: string }[];
}

export interface DepcruiseReport {
  summary: { totalCruised: number; violations: Violation[]; ruleSetUsed: { forbidden: Rule[] } };
}

function violationLine({ rule, from, to, cycle }: Violation): string {
  const path = cycle?.map((module) => module.name) ?? [to];
  return `${rule.name}: ${[from, ...path].join(' -> ')}`;
}

function violationLines({ violations, ruleSetUsed }: DepcruiseReport['summary']): string[] {
  const byRule = new Map<string, Violation[]>();
  for (const v of violations) byRule.set(v.rule.name, [...(byRule.get(v.rule.name) ?? []), v]);
  return [...byRule].flatMap(([name, group]) => {
    const lines = group.map(violationLine);
    const comment = ruleSetUsed.forbidden.find((rule) => rule.name === name)?.comment;
    return comment === undefined ? lines : [...lines, `  ${comment}`];
  });
}

function readReport(raw: string): { report: DepcruiseReport } | { problem: string } {
  if (raw.includes('missing-tsc-transpiler')) {
    return { problem: 'dependency-cruiser reported missing-tsc-transpiler' };
  }
  const start = raw.indexOf('{');
  if (start === -1) return { problem: 'dependency-cruiser produced no JSON report' };
  let report: Partial<DepcruiseReport>;
  try {
    report = JSON.parse(raw.slice(start, raw.lastIndexOf('}') + 1)) as Partial<DepcruiseReport>;
  } catch {
    return { problem: 'dependency-cruiser produced a JSON report that cannot be parsed' };
  }
  const { summary } = report;
  if (!summary) return { problem: 'dependency-cruiser produced a JSON report with no summary' };
  return { report: { summary } };
}

export function checkDepcruiseOutput(raw: string): string[] {
  const read = readReport(raw);
  if ('problem' in read) return [raw, read.problem];
  const { summary } = read.report;
  if (summary.totalCruised === 0) return ['dependency-cruiser cruised zero modules'];
  return violationLines(summary);
}
