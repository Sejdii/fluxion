import { expect, test } from 'vitest';
import { queryString, selectionKey, type Query } from '../src/query.js';

const query: Omit<Query, 'onlyAuthor'> = {
  repos: ['app'],
  since: '2026-03-01',
  until: '2026-04-30',
  period: 'monthly',
};

test('aFittedLoadAsksTheApiToFitThePeriod', () => {
  expect(queryString({ ...query, fitPeriod: true }, false)).toContain('fitPeriod=true');
});

test('fittingThePeriodKeepsTheSettingsPanel', () => {
  expect(selectionKey({ ...query, fitPeriod: true })).toBe(selectionKey(query));
});
