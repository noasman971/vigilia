/**
 * Clés d'une heure lues dans son script, côté Vigilia (phase 5, lot L8), dans la forme que `hours-keys.ts` donne à
 * l'oracle : `script`, et `versicleInPlaceOfChapter`. Appelées par `hours-engine-side.ts`.
 */
import { listScriptSections, type HourScript } from '@vigilia/liturgy-engine';
import type { ComparableValue } from './comparable-day.ts';
import { normalizeHourText } from './hours-keys.ts';

/**
 * Une section dans la forme comparée : son étiquette, puis ses lignes.
 * @param label Étiquette, sans « # » ; vide avant la première.
 * @param text Lignes jointes.
 */
export function formatHourSection(label: string, text: string): string {
  return normalizeHourText(`#${label}\n${text}`) ?? '';
}

/**
 * Valeur de la clé `script`.
 * @param script Script de l'heure (`buildHourScript`).
 * @returns Une chaîne par section, ou `null` : une partie n'est pas encore assemblée, et rien ne se compare.
 */
export function readHourScriptValue(script: HourScript): ComparableValue {
  const sections = listScriptSections(script.sections);
  const values = sections.flatMap(({ label, text }) =>
    text === null ? [] : [formatHourSection(label, text)],
  );
  return values.length === sections.length ? values : null;
}

/**
 * Valeur de la clé `versicleInPlaceOfChapter` : le verset dit à la place du capitule (règle `Capitulum Versum 2`).
 * @param script Script de l'heure (`buildHourScript`).
 * @returns Le verset, ou `null` si l'heure a son capitule, ou ni l'un ni l'autre.
 */
export function readVersicleInPlaceOfChapter({ sections }: HourScript): ComparableValue {
  const isReplaced = ({ title, parts }: HourScript['sections'][number]): boolean =>
    title !== null &&
    title.startsWith('Capitulum') &&
    parts.some(({ omission }) => omission?.reason === 'replaced');
  const texts = listScriptSections(sections.filter(isReplaced));
  return normalizeHourText(texts[0]?.text ?? null);
}
