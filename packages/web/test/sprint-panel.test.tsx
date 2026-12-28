import type { ShownSprint } from '@fluxion/insight';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { SprintPanel } from '#src/SprintPanel.tsx';
import { sprintDraftProblem } from '#src/sprint-draft.ts';
import { aShownSprint } from '#test/builders/sprint.ts';

const shown = aShownSprint();

function panel(sprint: ShownSprint | null, error: string | null = null): string {
  return renderToStaticMarkup(<SprintPanel sprint={sprint} error={error} disabled={false} onSave={() => undefined} />);
}

test('withNoSprintSetThePanelAsksForTheStartAndEndDates', () => {
  const markup = panel(null);

  expect(markup).toContain('Sprint start');
  expect(markup).toContain('Sprint end');
  expect(markup.match(/type="date"/g)).toHaveLength(2);
  expect(markup).toContain('>Save sprint<');
});

test('withNoSprintSetSaveIsDisabledUntilBothDatesAreGiven', () => {
  expect(panel(null)).toMatch(/<button[^>]*disabled=""[^>]*>Save sprint</);
});

test('withASprintSetThePanelShowsTheCurrentSprintInFullWithAnEditControl', () => {
  const markup = panel(shown);

  expect(markup).toContain('2026-05-18 to 2026-05-31');
  expect(markup).toContain('every 14 days');
  expect(markup).toContain('>Edit sprint<');
  expect(markup).not.toContain('type="date"');
});

test('aSprintErrorFromTheServerIsShownAsAnAlert', () => {
  expect(panel(null, 'The sprint end 2026-05-04 is before its start 2026-05-15')).toContain(
    'role="alert">The sprint end 2026-05-04 is before its start 2026-05-15<',
  );
});

test('anEndBeforeTheStartIsAProblem', () => {
  expect(sprintDraftProblem('2026-05-15', '2026-05-04')).toBe('The sprint end is before its start');
});

test('anEndOnOrAfterTheStartIsNoProblem', () => {
  expect([sprintDraftProblem('2026-05-04', '2026-05-04'), sprintDraftProblem('2026-05-04', '2026-05-15')]).toEqual([
    null,
    null,
  ]);
});

test('missingDatesAreNotYetAProblem', () => {
  expect(sprintDraftProblem('', '2026-05-04')).toBeNull();
});
