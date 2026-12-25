/**
 * Place des leçons de Matines (lot L12), à remplir par le lot L13 : leçons, répons et *Te Deum* (`docs/office.md`,
 * sections 5.5 et 5.6). Le script de l'heure appelle déjà chaque leçon, comme DO (« &lectio(1) ») ; les paragraphes dits à
 * sa place manquent, et l'heure composée le dit (`HourPart.isAssembled`).
 *
 * Le lot L13 rend ici les paragraphes d'une leçon : son titre (« Lectio 1 », `HourScriptBlock.title`), son texte et son
 * répons, ou le *Te Deum*. Rien d'autre ne change dans les nocturnes. `selectMatinsType` dit quelles leçons se lisent.
 */
import type { HourScriptCall } from '../hour-provider.ts';
import type { MatinsContext } from './matins-context.ts';

/** Leçons d'un nocturne, à trois nocturnes comme à un seul. */
export const LESSONS_PER_NOCTURN = 3;

/**
 * Leçon d'un nocturne, avec son répons.
 * @param _context Contexte de l'heure.
 * @param lesson Rang de la leçon : de 1 à 3, ou de 1 à 9.
 */
export function buildLessonCall(_context: MatinsContext, lesson: number): HourScriptCall {
  return { kind: 'call', token: `&lectio(${lesson})`, blocks: null };
}
