import { expect, test } from 'vitest';
import * as index from '../src/index.js';

const behaviour = import.meta.glob(['../src/features/**/*.ts', '../src/metric-groups.ts'], { eager: true });

function exportedBehaviour(): string[] {
  const hidden = new Set(Object.values(behaviour).flatMap((module) => Object.values(module)));
  return Object.entries(index)
    .filter(([, value]) => typeof value === 'function' && hidden.has(value))
    .map(([name]) => name);
}

test('theIndexExportsNoBehaviourThatBelongsBehindAUseCase', () => {
  expect(exportedBehaviour()).toEqual([]);
});
