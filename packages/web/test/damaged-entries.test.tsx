import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { DamagedEntriesNotice } from '../../pull-requests/src/web/index.js';

test('oneDamagedCachedMonthIsNamedInTheSingular', () => {
  const html = renderToStaticMarkup(
    <DamagedEntriesNotice damaged={[{ repository: 'github.com/acme/api', months: ['2026-04'] }]} />,
  );

  expect(html).toContain(
    '1 cached month of github.com/acme/api (2026-04) could not be read and was fetched again from GitHub. The file was replaced.',
  );
});
