export interface DateRange {
  since: string;
  until: string;
}

export interface InstantRange {
  first: string;
  last: string;
}

export type ReadWindow = Partial<DateRange>;
