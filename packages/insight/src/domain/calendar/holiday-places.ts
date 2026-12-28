export interface HolidayPlace {
  code: string;
  name: string;
}

export interface HolidayPlaces {
  countries(): HolidayPlace[];
  regionsOf(country: string): HolidayPlace[];
}

export class InMemoryHolidayPlaces implements HolidayPlaces {
  constructor(
    private readonly listedCountries: readonly HolidayPlace[] = [],
    private readonly regionsByCountry: Record<string, readonly HolidayPlace[]> = {},
  ) {}

  countries(): HolidayPlace[] {
    return [...this.listedCountries];
  }

  regionsOf(country: string): HolidayPlace[] {
    return [...(this.regionsByCountry[country] ?? [])];
  }
}
