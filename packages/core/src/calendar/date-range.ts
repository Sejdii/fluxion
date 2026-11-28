export interface DateRange {
  since: string;
  until: string;
}

export type ReadWindow = Partial<DateRange>;
