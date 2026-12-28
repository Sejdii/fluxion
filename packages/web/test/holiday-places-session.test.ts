import { expect, test, vi } from 'vitest';
import { createLoadSession } from '#src/load-session.ts';
import type { DashboardSource } from '#src/dashboard-state.ts';
import { fakeSource } from '#test/fake-source.ts';

const GERMANY = { code: 'DE', name: 'Germany' };
const BAVARIA = { code: 'DE-BY', name: 'Bayern' };

function sessionOver(source: Partial<DashboardSource>) {
  return createLoadSession({ source: fakeSource(source), storage: undefined, today: () => new Date() });
}

const listing = { holidayCountries: async () => [GERMANY], holidayRegions: async () => [BAVARIA] };

test('askingForNoCountryLoadsOnlyTheCountries', async () => {
  const session = sessionOver(listing);

  session.loadHolidayPlaces(undefined);

  await vi.waitFor(() => expect(session.getState().holidayPlaces.countries).toEqual([GERMANY]));
  expect(session.getState().holidayPlaces.regions).toEqual({});
});

test('askingForACountryAlsoLoadsItsRegions', async () => {
  const session = sessionOver(listing);

  session.loadHolidayPlaces('DE');

  await vi.waitFor(() => expect(session.getState().holidayPlaces.regions).toEqual({ DE: [BAVARIA] }));
});

const offline = () => Promise.reject(new Error('offline'));

async function sessionThatFailedOnce() {
  const holidayCountries = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue([GERMANY]);
  const session = sessionOver({ holidayCountries });
  session.loadHolidayPlaces(undefined);
  await vi.waitFor(() => expect(session.getState().holidayPlaces.error).toBe('offline'));
  return session;
}

test('aFailedListIsAskedForAgain', async () => {
  const session = await sessionThatFailedOnce();

  session.loadHolidayPlaces(undefined);

  await vi.waitFor(() => expect(session.getState().holidayPlaces.countries).toEqual([GERMANY]));
});

test('askingAgainClearsThePreviousFailure', async () => {
  const session = await sessionThatFailedOnce();

  session.loadHolidayPlaces(undefined);

  expect(session.getState().holidayPlaces.error).toBeNull();
});

test('aListThatArrivesDoesNotHideTheFailureOfTheOther', async () => {
  const session = sessionOver({ holidayCountries: async () => [GERMANY], holidayRegions: offline });

  session.loadHolidayPlaces('DE');

  await vi.waitFor(() =>
    expect(session.getState().holidayPlaces).toEqual({ countries: [GERMANY], regions: {}, error: 'offline' }),
  );
});
