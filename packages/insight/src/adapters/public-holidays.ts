import Holidays from 'date-holidays';
import { dayAfter, DAY_MS, type HolidayPlaces, type PublicHolidays } from '#src/domain/index.ts';

const WHOLE_DAY_START = '00:00:00';
const DATE_LENGTH = 10;
const TIME_AT = DATE_LENGTH + 1;

function partsOf(code: string) {
  const [country, region, ...rest] = code.split('-') as [string, string?, ...string[]];
  return { country, region, rest };
}

function holidaysOf(code: string): Holidays {
  const { country, region } = partsOf(code);
  return region === undefined ? new Holidays(country) : new Holidays(country, region);
}

function datesFrom(first: string, count: number): string[] {
  const dates = [first];
  while (dates.length < count) dates.push(dayAfter(dates[dates.length - 1] as string));
  return dates;
}

function publicDatesIn(holidays: Holidays, year: number): string[] {
  return holidays
    .getHolidays(year)
    .filter((holiday) => holiday.type === 'public' && holiday.date.startsWith(WHOLE_DAY_START, TIME_AT))
    .flatMap(({ date, start, end }) =>
      datesFrom(date.slice(0, DATE_LENGTH), Math.round((end.getTime() - start.getTime()) / DAY_MS)),
    );
}

export function bundledPublicHolidays(): PublicHolidays & HolidayPlaces {
  const library = new Holidays();
  const datesByCodeAndYear = new Map<string, Set<string>>();
  const datesOf = (code: string, year: number): Set<string> => {
    const key = `${code} ${year}`;
    const cached = datesByCodeAndYear.get(key);
    if (cached) return cached;
    const holidays = holidaysOf(code);
    const dates = new Set([year - 1, year].flatMap((each) => publicDatesIn(holidays, each)));
    datesByCodeAndYear.set(key, dates);
    return dates;
  };
  const regionNames = (country: string): Record<string, string> => library.getStates(country, 'en') ?? {};
  return {
    countries: () => Object.entries(library.getCountries('en')).map(([code, name]) => ({ code, name })),
    regionsOf: (country) =>
      Object.entries(regionNames(country)).map(([region, name]) => ({ code: `${country}-${region}`, name })),
    knows: (code) => {
      const { country, region, rest } = partsOf(code);
      if (rest.length > 0 || !Object.hasOwn(library.getCountries(), country)) return false;
      return region === undefined || Object.hasOwn(regionNames(country), region);
    },
    isPublicHoliday: (code, date) => datesOf(code, Number(date.slice(0, 4))).has(date),
  };
}
