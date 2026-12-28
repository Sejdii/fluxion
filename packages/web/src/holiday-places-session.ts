import type { HolidayPlace } from '@fluxion/insight';

export interface HolidayPlacesShown {
  countries: HolidayPlace[];
  regions: Record<string, HolidayPlace[]>;
  error: string | null;
}

export const NO_HOLIDAY_PLACES: HolidayPlacesShown = { countries: [], regions: {}, error: null };

export interface HolidayPlacesSource {
  holidayCountries(): Promise<HolidayPlace[]>;
  holidayRegions(country: string): Promise<HolidayPlace[]>;
}

export interface HolidayPlacesActions {
  loadHolidayPlaces(country: string | undefined): void;
}

export interface HolidayPlacesContext {
  source: HolidayPlacesSource;
  store: {
    getState(): { holidayPlaces: HolidayPlacesShown };
    update(change: { holidayPlaces: HolidayPlacesShown }): void;
  };
}

export function holidayPlacesActions({ source, store }: HolidayPlacesContext): HolidayPlacesActions {
  const shown = () => store.getState().holidayPlaces;
  const show = (change: Partial<HolidayPlacesShown>) => store.update({ holidayPlaces: { ...shown(), ...change } });
  const fail = (error: Error) => show({ error: error.message });
  return {
    loadHolidayPlaces(country) {
      if (shown().countries.length === 0)
        source.holidayCountries().then((countries) => show({ countries, error: null }), fail);
      if (country === undefined || shown().regions[country]) return;
      source
        .holidayRegions(country)
        .then((regions) => show({ regions: { ...shown().regions, [country]: regions }, error: null }), fail);
    },
  };
}
