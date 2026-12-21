export function sprintDraftProblem(start: string, end: string): string | null {
  return start !== '' && end !== '' && end < start ? 'The sprint end is before its start' : null;
}

export function canSaveSprint(start: string, end: string): boolean {
  return start !== '' && end !== '' && sprintDraftProblem(start, end) === null;
}
