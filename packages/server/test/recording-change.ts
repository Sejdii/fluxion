export function recordingChange<Answer>(answer: Answer) {
  const entries: string[] = [];
  const change = (entry: string) => {
    entries.push(entry);
    return Promise.resolve(answer);
  };
  return { entries, change };
}
