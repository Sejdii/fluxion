export interface DashboardProgress {
  fetchedMonths: number;
  totalMonths: number;
}

export type ProgressListener = (progress: DashboardProgress) => void;
