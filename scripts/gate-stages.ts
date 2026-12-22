export interface Step {
  name: string;
  run: string;
}

export interface Stage {
  name: string;
  steps: Step[];
}

export interface GateResult {
  passed: boolean;
  failedSteps: string[];
  skippedStages: { stage: string; failedStage: string }[];
}

export type StepRunner = (step: Step) => Promise<boolean>;

export async function runStages(stages: Stage[], runStep: StepRunner): Promise<GateResult> {
  const result: GateResult = { passed: true, failedSteps: [], skippedStages: [] };
  let failedStage: string | undefined;
  for (const { name, steps } of stages) {
    if (failedStage !== undefined) {
      result.skippedStages.push({ stage: name, failedStage });
      continue;
    }
    const outcomes = await Promise.all(steps.map((step) => runStep(step)));
    const failed = steps.filter((_, i) => !outcomes[i]).map((step) => step.name);
    if (failed.length === 0) continue;
    result.failedSteps.push(...failed);
    failedStage = name;
  }
  result.passed = failedStage === undefined;
  return result;
}
