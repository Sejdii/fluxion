import { NEUTRAL_JUDGEMENT, type MetricPresentation, type Preference } from '@fluxion/insight';

export interface Presentation {
  name: string;
  help: string;
  onlyAuthorHelp?: string;
  preference?: Preference;
  words?: [rising: string, falling: string];
  position: number;
}

export type UnplacedPresentation = Omit<Presentation, 'position'>;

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
