import { join } from 'node:path';
import { expect, test } from 'vitest';
import { fluxionHome } from '../../src/adapters/index.js';

const home = '/tmp/fluxion-elsewhere';

test('theLocalCacheIsKeptInFluxionHomeWhenItIsSet', () => {
  expect(fluxionHome({ FLUXION_HOME: home }, '/home/ann')).toBe(home);
});

test('theLocalCacheIsKeptInDotFluxionInTheHomeFolderByDefault', () => {
  expect(fluxionHome({}, '/home/ann')).toBe(join('/home/ann', '.fluxion'));
});
