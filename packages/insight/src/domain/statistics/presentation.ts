export type Preference = 'lower' | 'higher' | 'neutral';

export interface MetricPresentation {
  name: string;
  help: string;
  preference: Preference;
  words: [rising: string, falling: string];
  position: number;
}

export type Judgement = Pick<MetricPresentation, 'preference' | 'words'>;

export const NEUTRAL_JUDGEMENT: Judgement = { preference: 'neutral', words: ['more', 'fewer'] };
