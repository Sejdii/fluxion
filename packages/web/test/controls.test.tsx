import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Controls } from '#src/Controls.tsx';
import type { WorkSchedule } from '@fluxion/insight';
import type { HolidayPlacesShown } from '#src/holiday-places-session.ts';
import type { Query } from '#src/query.ts';
import { aRepositoryOption } from '#test/builders/repository-option.ts';

const today = new Date('2026-11-22T15:00:00Z');

const holidayPlaces: HolidayPlacesShown = {
  countries: [{ code: 'DE', name: 'Germany' }],
  regions: { DE: [{ code: 'DE-BY', name: 'Bayern' }] },
  error: null,
};

function controls(overrides: Partial<Query>, places = holidayPlaces): string {
  const applied: Query = { repos: ['app'], since: '2025-01-01', until: '2026-11-22', period: 'monthly', ...overrides };
  return renderToStaticMarkup(
    <Controls
      options={[aRepositoryOption({ name: 'app' })]}
      applied={applied}
      dayPeriodMaxMonths={12}
      today={today}
      onApply={() => undefined}
      disabled={false}
      onManageAgents={() => undefined}
      holidays={{ places, onLoadPlaces: () => undefined }}
      initiallyOpen
    />,
  );
}

test('yearPeriodShowsTwoYearSelectsInsteadOfDateInputs', () => {
  const markup = controls({ period: 'yearly' });
  expect(markup.match(/<select/g)).toHaveLength(2);
  expect(markup).not.toContain('type="date"');
});

test('yearSelectsShowTheYearsOfTheRange', () => {
  const markup = controls({ period: 'yearly' });
  expect(markup).toContain('<option value="2025" selected="">2025</option>');
  expect(markup).toContain('<option value="2026" selected="">2026</option>');
});

test('otherPeriodsKeepTheDateInputs', () => {
  const markup = controls({ period: 'weekly' });
  expect(markup.match(/type="date"/g)).toHaveLength(2);
  expect(markup).not.toContain('<select');
});

const schedule: WorkSchedule = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  start: '09:00',
  end: '17:00',
  timeZone: 'Europe/Warsaw',
};

test('settingsWithoutAScheduleOnlyOfferTheToggle', () => {
  const markup = controls({ workSchedule: 'off' });
  expect(markup).toContain('Measure in working time');
  expect(markup).not.toContain('type="time"');
});

test('settingsWithAScheduleShowDaysHoursAndTimeZone', () => {
  const markup = controls({ workSchedule: schedule });
  expect(markup.match(/type="time"/g)).toHaveLength(2);
  expect(markup).toContain('<option value="Europe/Warsaw" selected="">Europe/Warsaw</option>');
  expect(markup.match(/type="checkbox" checked=""/g)).toHaveLength(1 + 1 + 5);
});

test('settingsListTheHolidaysWithARemoveButtonForEach', () => {
  const markup = controls({ workSchedule: { ...schedule, holidays: ['2026-12-24', '2027-05-02'] } });

  expect(markup).toContain('aria-label="Remove holiday 2026-12-24"');
  expect(markup).toContain('aria-label="Remove holiday 2027-05-02"');
});

test('settingsSelectTheCountryAndRegionOfTheSchedule', () => {
  const markup = controls({ workSchedule: { ...schedule, holidayCountry: 'DE-BY' } });
  expect(markup).toContain('<option value="DE" selected="">Germany</option>');
  expect(markup).toContain('<option value="DE-BY" selected="">Bayern</option>');
});

test('settingsOfferNoRegionWithoutACountry', () => {
  expect(controls({ workSchedule: schedule })).not.toContain('Region');
});

test('settingsKeepACountryTheListDoesNotHaveSelected', () => {
  const places = { countries: [], regions: {}, error: null };
  const markup = controls({ workSchedule: { ...schedule, holidayCountry: 'DE-BY' } }, places);
  expect(markup).toContain('<option value="DE" selected="">DE</option>');
  expect(markup).toContain('<option value="DE-BY" selected="">DE-BY</option>');
});

test('settingsSayWhyTheCountryListIsMissing', () => {
  const places = { countries: [], regions: {}, error: 'offline' };
  expect(controls({ workSchedule: schedule }, places)).toContain('offline');
});

test('settingsOfferNoHolidaysWithoutAWorkingTimeSchedule', () => {
  expect(controls({ workSchedule: 'off' })).not.toContain('Holiday');
});

test('settingsOfferNoComparisonWithThePreviousRangeAndNoLargeLoadThreshold', () => {
  const markup = controls({ workSchedule: 'off' });
  expect(markup).not.toContain('Compare with previous range');
  expect(markup).not.toContain('Large load threshold');
  expect(markup).not.toContain('type="radio"');
  expect(markup).not.toContain('type="number"');
});

test('applyIsDisabledUntilTheScheduleChanges', () => {
  expect(controls({ workSchedule: schedule })).toContain('class="apply" disabled=""');
});

function repositories(...hosts: string[]): string {
  const options = hosts.map((host, index) =>
    aRepositoryOption({ path: `repo${index}`, name: `acme/repo${index}`, host }),
  );
  const applied: Query = { repos: ['repo0'], since: '2025-01-01', until: '2026-11-22', period: 'monthly' };
  return renderToStaticMarkup(
    <Controls
      options={options}
      applied={applied}
      dayPeriodMaxMonths={12}
      today={today}
      onApply={() => undefined}
      disabled={false}
      onManageAgents={() => undefined}
      holidays={{ places: holidayPlaces, onLoadPlaces: () => undefined }}
      initiallyOpen
    />,
  );
}

test('repositoriesOnSeveralHostsAreGroupedUnderTheirHost', () => {
  const markup = repositories('github.corp.example', 'github.com');

  expect(markup).toMatch(/github\.com<\/legend>.*acme\/repo1.*github\.corp\.example<\/legend>.*acme\/repo0/);
});

test('repositoriesOnOneHostShowNoHost', () => {
  expect(repositories('github.corp.example', 'github.corp.example')).not.toContain('github.corp.example');
});

test('yearChoicesFollowTodayInTheServerTimeZone', () => {
  const applied: Query = { repos: ['app'], since: '2025-01-01', until: '2026-11-22', period: 'yearly' };
  const newYearInWarsaw = new Date('2026-12-31T23:30:00Z');

  const markup = renderToStaticMarkup(
    <Controls
      options={[]}
      applied={applied}
      dayPeriodMaxMonths={12}
      today={newYearInWarsaw}
      serverTimeZone="Europe/Warsaw"
      onApply={() => undefined}
      disabled={false}
      onManageAgents={() => undefined}
      holidays={{ places: holidayPlaces, onLoadPlaces: () => undefined }}
      initiallyOpen
    />,
  );

  expect(markup).toContain('<option value="2027">2027</option>');
});

test('sprintIsOfferedNextToDayWeekMonthAndYear', () => {
  const markup = controls({ period: 'sprint' });

  expect(markup).toMatch(/aria-pressed="true"[^>]*>Sprint</);
  expect(markup).toMatch(/aria-pressed="false"[^>]*>Year</);
});

test('settingsOfferToManageAgents', () => {
  const markup = controls({ workSchedule: 'off' });

  expect(markup).toContain('Manage agents');
});
