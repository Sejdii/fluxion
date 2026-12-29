import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Distribution } from '#src/index.ts';

function labelHeights(markup: string): number[] {
  return [...markup.matchAll(/class="bin-marker".*?<text[^>]* y="([^"]+)"/g)].map((match) => Number(match[1]));
}

test('markersAtTheSameValueHaveTheirLabelsOnSeparateRows', () => {
  const markup = renderToStaticMarkup(
    <Distribution
      label="Distribution of review waiting time"
      title="Distribution over the range"
      description="How the merged PRs spread"
      bins={[{ label: '<1h', count: 3, share: 1 }]}
      markers={[
        { label: 'median', binIndex: 0, offsetInBin: 0.2 },
        { label: 'p90', binIndex: 0, offsetInBin: 0.2 },
      ]}
      notes={[]}
    />,
  );

  const [median = 0, p90 = 0] = labelHeights(markup);
  expect(p90 - median).toBeGreaterThanOrEqual(18);
});
