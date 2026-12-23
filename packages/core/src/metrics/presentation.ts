export type Preference = 'lower' | 'higher' | 'neutral';

export interface Presentation {
  name: string;
  help: string;
  onlyAuthorHelp?: string;
  preference?: Preference;
  words?: [rising: string, falling: string];
  position: number;
}

export type UnplacedPresentation = Omit<Presentation, 'position'>;

export interface MetricPresentation {
  name: string;
  help: string;
  preference: Preference;
  words: [rising: string, falling: string];
  position: number;
}

export type Judgement = Pick<MetricPresentation, 'preference' | 'words'>;

export const NEUTRAL_JUDGEMENT: Judgement = { preference: 'neutral', words: ['more', 'fewer'] };

export function presentationOf(
  {
    name,
    help,
    onlyAuthorHelp,
    preference = NEUTRAL_JUDGEMENT.preference,
    words = NEUTRAL_JUDGEMENT.words,
    position,
  }: Presentation,
  onlyAuthor: boolean,
): MetricPresentation {
  return { name, help: (onlyAuthor && onlyAuthorHelp) || help, preference, words, position };
}
