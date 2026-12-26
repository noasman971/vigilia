/** Couleurs et classe d'un jour, en quelques mots : « Rouge, 2ᵉ classe ». Pur. */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { CLASS_WORDS } from '../ui/liturgical-words.ts';
import { describeColorLines } from './color-lines.ts';
import type { DayView } from './day-view.ts';

/** Une ligne : sa pastille, ses mots, et ce que dit le lecteur d'écran (« deuxième classe »). */
export type DayLine = {
  readonly color: LiturgicalColor;
  readonly allowedColor: LiturgicalColor | null;
  readonly written: string;
  readonly spoken: string;
};

/** Lignes d'un jour ; la classe suit la première. Vide si le moteur n'a trouvé aucune couleur. */
export function describeDayLines(
  day: Pick<DayView, 'classNumber' | 'color' | 'dayOfWeek' | 'masses'>,
): readonly DayLine[] {
  const words = day.classNumber === null ? null : CLASS_WORDS[day.classNumber];
  return describeColorLines(day).map(({ text, ...colors }, index) =>
    index > 0 || words === null
      ? { ...colors, written: text, spoken: text }
      : { ...colors, written: `${text}, ${words.written}`, spoken: `${text}, ${words.spoken}` },
  );
}
