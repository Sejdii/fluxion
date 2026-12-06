export interface ShallowNote {
  repository: string;
  oldestCommit: string;
  text: string;
}

export function shallowNoteOf(repository: string, oldestCommit: string): ShallowNote {
  const text = `${repository} is a shallow clone: history before ${oldestCommit}, its oldest commit present, is incomplete, so earlier periods are not a quiet start`;
  return { repository, oldestCommit, text };
}
