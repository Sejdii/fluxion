import { join } from 'node:path';
import { expect, test } from 'vitest';
import { fluxionHome } from '../../src/adapters/index.ts';

const home = '/tmp/fluxion-elsewhere';

test('theFluxionHomeIsTheOneThatIsSet', () => {
  expect(fluxionHome({ FLUXION_HOME: home }, '/home/ann')).toBe(home);
});

test('theFluxionHomeIsDotFluxionInTheHomeFolderByDefault', () => {
  expect(fluxionHome({}, '/home/ann')).toBe(join('/home/ann', '.fluxion'));
});
