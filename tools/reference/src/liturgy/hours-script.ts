/**
 * Clé `script` d'une heure, côté Vigilia (phase 5, lot L8) : le script du moteur, dans la forme que `hours-keys.ts` donne
 * à l'oracle. Pas encore branchée : `hours-engine-side.ts` (lot L6) l'appellera quand toute heure sera assemblée.
 */
// Import par le chemin, le temps de la piste : ces fonctions passent dans l'index du moteur à la fusion.
import { listScriptSections } from '../../../../packages/liturgy-engine/src/office/hour-script-section.ts';
import type { HourScript } from '../../../../packages/liturgy-engine/src/office/hour-script.ts';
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
