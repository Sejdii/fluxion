export interface Step {
  name: string;
  run: string;
}

export interface Stage {
  name: string;
  prepare?: Step;
  steps: Step[];
}

export interface GateResult {
  passed: boolean;
  failedSteps: string[];
  failedStage?: string;
  skippedStages: string[];
}

export type StepRunner = (step: Step) => Promise<boolean>;

export async function runStages(stages: Stage[], runStep: StepRunner): Promise<GateResult> {
  const failedSteps: string[] = [];
  const skippedStages: string[] = [];
  let failedStage: string | undefined;
  for (const { name, prepare, steps } of stages) {
    if (failedStage !== undefined) {
      skippedStages.push(name);
      continue;
    }
    if (prepare && !(await runStep(prepare))) {
      failedSteps.push(prepare.name);
      failedStage = name;
      continue;
    }
    const outcomes = await Promise.all(steps.map((step) => runStep(step)));
    const failed = steps.filter((_, i) => !outcomes[i]).map((step) => step.name);
    if (failed.length === 0) continue;
    failedSteps.push(...failed);
    failedStage = name;
  }
  return { passed: failedSteps.length === 0, failedSteps, failedStage, skippedStages };
}
