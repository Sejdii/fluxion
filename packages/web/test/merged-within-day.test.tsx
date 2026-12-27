import type { SharePanel } from '@fluxion/insight';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { SharePanelFigure } from '../../pull-requests/src/web/index.js';
import { CLOCK_DAY } from '../src/working-day.js';
import { aTrend } from './builders/trend.js';
import { KIT } from '../src/kit.js';

const panel: SharePanel = {
  title: 'Merged within a day',
  description: 'Share of merged PRs merged within 24 hours of being ready for review',
  partLabel: 'within a day',
  restLabel: 'longer',
  presentation: { preference: 'higher', words: ['faster', 'slower'] },
  rows: [{ period: '2026-01', n: 4, part: 3, values: { share: 75 } }],
  singleValue: { n: 4, part: 3, values: { share: 75 } },
  trend: aTrend({
    verdict: 'rising',
    percent: 20,
    first: { periods: ['2026-01'], value: 50 },
    last: { periods: ['2026-01'], value: 60 },
  }),
};

function figure(): string {
  return renderToStaticMarkup(<SharePanelFigure kit={KIT} panel={panel} period="monthly" day={CLOCK_DAY} />);
}

test('thePanelShowsItsWordingAndTheCountsBehindTheShare', () => {
  const markup = figure();

  expect(markup).toContain('aria-label="Merged within a day"');
  expect(markup).toContain('merged within 24 hours of being ready for review');
  expect(markup).toContain('75%</b> over the range (3 of 4 PRs)');
  expect(markup).toContain('aria-label="2026-01: 3 of 4 PRs within a day (75%)"');
  expect(markup).toContain('longer');
});

test('aRisingShareIsShownAsFasterAndGood', () => {
  const markup = figure();

  expect(markup).toContain('data-tone="good"');
  expect(markup).toContain('20% faster');
});
