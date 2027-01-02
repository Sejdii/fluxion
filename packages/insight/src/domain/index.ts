export { countedDates, countedDays } from '#src/domain/calendar/counted-days.ts';
export { overlapOf } from '#src/domain/calendar/date-range.ts';
export type { DateRange, InstantRange } from '#src/domain/calendar/date-range.ts';
export { InMemoryHolidayPlaces } from '#src/domain/calendar/holiday-places.ts';
export type { HolidayPlace, HolidayPlaces } from '#src/domain/calendar/holiday-places.ts';
export { createHolidayPlaceUseCases } from '#src/domain/holiday-place-use-cases.ts';
export type { HolidayPlaceUseCasePorts, HolidayPlaceUseCases } from '#src/domain/holiday-place-use-cases.ts';
export { InMemoryPublicHolidays } from '#src/domain/calendar/public-holidays.ts';
export type { PublicHolidays } from '#src/domain/calendar/public-holidays.ts';
export { DAY_MS, dayAfter, dayBefore, dayCount, isoDate, utcDay } from '#src/domain/calendar/dates.ts';
export { bucketsOf } from '#src/domain/calendar/periods.ts';
export type { Bucketing, PeriodBucket } from '#src/domain/calendar/periods.ts';
export {
  DAY_PERIOD_MAX_MONTHS,
  EARLIEST_DATE,
  MIN_TREND_PERIODS,
  OVERALL_LABEL,
  PERIODS,
  ReversedRangeError,
  resolveRange,
} from '#src/domain/calendar/range.ts';
export type { Period, QueryPeriod } from '#src/domain/calendar/range.ts';
export { resolvePeriods } from '#src/domain/calendar/resolve-periods.ts';
export type { PeriodRequest, ResolvedPeriods } from '#src/domain/calendar/resolve-periods.ts';
export { NoSprintError, isValidSprint } from '#src/domain/calendar/sprint.ts';
export type { ShownSprint, Sprint } from '#src/domain/calendar/sprint.ts';
export { MINUTES_PER_HOUR, UTC, calendarDateOf, calendarZoneOf, clockAt } from '#src/domain/calendar/time-zone.ts';
export { instantsCovering, isoDateOf, utcDatesCovering } from '#src/domain/calendar/time-zone.ts';
export type { ClockReading } from '#src/domain/calendar/time-zone.ts';
export {
  MONDAY_FIRST,
  parseWorkSchedule,
  weekdayOf,
  weekdayOfDate,
  WEEKDAYS_STATISTIC,
  weekdaysOf,
  workingMinutesOf,
} from '#src/domain/calendar/work-schedule.ts';
export type { Weekday, WorkSchedule, WorkScheduleInput } from '#src/domain/calendar/work-schedule.ts';
export { checkHolidayCountry, scheduleFactsOf, workingCalendarOf } from '#src/domain/calendar/working-calendar.ts';
export type { CountedInterval, WorkingCalendar } from '#src/domain/calendar/working-calendar.ts';
export { workingHoursBetween } from '#src/domain/calendar/working-time.ts';
export { DataError, UsageError } from '#src/domain/errors.ts';
export { overrideWorkSchedule } from '#src/domain/override-work-schedule.ts';
export type { RequestedWorkSchedule } from '#src/domain/override-work-schedule.ts';
export { InMemorySprintSetting } from '#src/domain/sprint-setting.ts';
export type { SprintSetting } from '#src/domain/sprint-setting.ts';
export { createSprintUseCases, sprintOfPeriod, withSprint } from '#src/domain/sprint-use-cases.ts';
export type { SprintUseCasePorts, SprintUseCases } from '#src/domain/sprint-use-cases.ts';
export { createDashboardUseCases } from '#src/domain/dashboard-use-cases.ts';
export type {
  DashboardUseCasePorts,
  DashboardUseCases,
  GroupsQuery,
  RepositoryChoices,
} from '#src/domain/dashboard-use-cases.ts';
export { queryResolverOf, scheduleOverride } from '#src/domain/query-resolver.ts';
export type { DashboardQuery, QueryResolverPorts } from '#src/domain/query-resolver.ts';
export type {
  GroupAvailability,
  GroupListing,
  GroupQuery,
  LoadingMessage,
  MetricGroup,
  Repository,
} from '#src/domain/metric-group.ts';
export type { DashboardProgress, ProgressListener } from '#src/domain/progress.ts';
export { summariesOf } from '#src/domain/metric-info.ts';
export type { MetricInfo, MetricSummary } from '#src/domain/metric-info.ts';
export {
  OptionNotAcceptedError,
  checkOptionValue,
  checkOptions,
  declaredBy,
  declares,
  describedOptions,
} from '#src/domain/metric-option.ts';
export type { DeclaredMetricOption, MetricOption, MetricOptions, OptionSpec } from '#src/domain/metric-option.ts';
export type { GroupMetric, GroupResult, GroupRow, GroupSummary } from '#src/domain/result/group-result.ts';
export {
  breakdownFieldOf,
  brokenDownRepositoriesOf,
  checkBreakdown,
  groupedIntoOther,
} from '#src/domain/broken-down-repositories.ts';
export type { BrokenDownRepository } from '#src/domain/broken-down-repositories.ts';
export type { RepositoryBreakdown } from '#src/domain/result/repository-breakdown.ts';
export type { MetricResult, MetricRow } from '#src/domain/result/metric-result.ts';
export type { ChartDimension, MetricChart } from '#src/domain/result/metric-chart.ts';
export type { NoticePanel, NoticeTone, Panel } from '#src/domain/result/panel.ts';
export type { ViewKind } from '#src/domain/result/view-kind.ts';
export type { Coverage } from '#src/domain/statistics/coverage.ts';
export { LOW_SAMPLE_THRESHOLD, isLowSample } from '#src/domain/statistics/low-sample.ts';
export { percentShare } from '#src/domain/statistics/percent-share.ts';
export { NEUTRAL_JUDGEMENT, presentationOf } from '#src/domain/statistics/presentation.ts';
export type {
  Judgement,
  MetricPresentation,
  Preference,
  Presentation,
  UnplacedPresentation,
} from '#src/domain/statistics/presentation.ts';
export { summaryOf } from '#src/domain/statistics/sample-summary.ts';
export type { SampleSummary } from '#src/domain/statistics/sample-summary.ts';
export { seriesOf } from '#src/domain/statistics/series.ts';
export type { Series, SeriesBucket, SeriesInput, SeriesRow } from '#src/domain/statistics/series.ts';
export { shareOf, sharePanelOf } from '#src/domain/statistics/share-panel.ts';
export type {
  ShareCount,
  SharePanel,
  SharePanelInput,
  SharePanelRow,
  SharePanelSummary,
  SharePanelWording,
  SharePeriod,
} from '#src/domain/statistics/share-panel.ts';
export { medianOf, rounded, summarize } from '#src/domain/statistics/statistics.ts';
export type { Statistic } from '#src/domain/statistics/statistics.ts';
export { trendOf } from '#src/domain/statistics/trend.ts';
export type {
  NotEnoughPeriods,
  Trend,
  TrendEnd,
  TrendFigure,
  TrendFit,
  TrendLayers,
  TrendPoint,
  TrendRow,
  TrendVerdict,
} from '#src/domain/statistics/trend.ts';
