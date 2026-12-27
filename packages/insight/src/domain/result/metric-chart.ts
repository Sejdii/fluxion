export interface ChartDimension {
  label: string;
  options: string[];
}

export interface MetricChart {
  title: string;
  dimensions: ChartDimension[];
  ids: string[];
}
