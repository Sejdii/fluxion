export type Preference = 'lower' | 'higher' | 'neutral';

export interface Presentation {
  name: string;
  help: string;
  onlyAuthorHelp?: string;
  preference?: Preference;
  words?: [rising: string, falling: string];
  position: number;
}

export interface MetricPresentation {
  name: string;
  help: string;
  preference: Preference;
  words: [rising: string, falling: string];
  position: number;
}

export function presentationOf(
  { name, help, onlyAuthorHelp, preference = 'neutral', words = ['more', 'fewer'], position }: Presentation,
  onlyAuthor: boolean,
): MetricPresentation {
  return { name, help: (onlyAuthor && onlyAuthorHelp) || help, preference, words, position };
}
