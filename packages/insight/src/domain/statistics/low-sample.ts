export const LOW_SAMPLE_THRESHOLD = 5;

export function isLowSample(sampleSize: number): boolean {
  return sampleSize < LOW_SAMPLE_THRESHOLD;
}
