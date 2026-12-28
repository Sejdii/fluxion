export interface PublicHolidays {
  knows(code: string): boolean;
  isPublicHoliday(code: string, date: string): boolean;
}

export class InMemoryPublicHolidays implements PublicHolidays {
  constructor(private readonly datesByCode: Record<string, readonly string[]> = {}) {}

  knows(code: string): boolean {
    return Object.hasOwn(this.datesByCode, code);
  }

  isPublicHoliday(code: string, date: string): boolean {
    return this.knows(code) && (this.datesByCode[code] as readonly string[]).includes(date);
  }
}
