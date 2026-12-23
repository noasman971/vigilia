/**
 * Messe entière, au fil (phase 3 ; `docs/messe.md`, « Ordinaire de la messe ») : l'ordinaire et les
 * propres, dans l'ordre où ils se disent, avec les parties que la règle ajoute avant et après. Rubriques
 * montrées. Messe « Full text » (vendredi et samedi saints) : [Prelude] seule.
 *
 * Divinum Officium est suivi. Ce qu'il fait contre une rubrique écrite, ou sans elle, est posé au
 * propriétaire (registre des décisions, « Affichage (phase 3) »).
 */
import type { CalendarData, TextLookup } from '@vigilia/content-schema';
import type { EngineSettings } from '../../settings.ts';
import type { ComposedPart } from '../added-parts.ts';
import { composeMass } from '../compose-mass.ts';
import type { MassPlan } from '../mass-plan.ts';
import { readCallText, type CallContext } from './ordinary-calls.ts';
import { createOrdinaryContext, describeWholeSources, replaceCanonNames } from './ordinary-context.ts';
import { buildAddedPart, buildOrdinaryParts } from './ordinary-parts.ts';
import { assembleScript, describeRecorder, readOrdoLines } from './ordinary-script.ts';
import type { ComposedOrdinary, MassPart } from './ordinary-types.ts';

/** Partie ajoutée, si la règle la demande. DO laisse « N.p » et « N.b » du canon de la Vigile pascale. */
function buildPart(
  context: CallContext,
  key: 'prelude' | 'post-missam',
  part: ComposedPart | null,
): readonly MassPart[] {
  if (part === null) return [];
  const text = replaceCanonNames(part.text, context.reader.decisions.settings);
  return [buildAddedPart(context, key, text, describeWholeSources(part.sources))];
}

/**
 * Messe d'un plan, au fil : ordinaire, propres et parties ajoutées.
 * @param plan Plan de la messe du jour (`planMass`).
 * @param massNumber Numéro de la messe (1 à 3).
 * @param data Instantané du calendrier (le même que pour le plan).
 * @param texts Lecture des textes de la base.
 * @param settings Politique, options imposées et noms (les mêmes que pour le plan).
 * @throws RangeError si le plan n'a pas cette messe.
 * @throws Error si la base n'a pas l'Ordo.
 */
export function composeOrdinary(
  plan: MassPlan,
  massNumber: number,
  data: CalendarData,
  texts: TextLookup,
  settings: EngineSettings,
): ComposedOrdinary {
  const composed = composeMass(plan, massNumber, data, texts, settings, { showsRubrics: true });
  const { date, file, isFullText, explanation: own } = composed;
  const ordinary = createOrdinaryContext(plan, massNumber, data, texts, settings);
  const context: CallContext = { ...ordinary, propers: composed.sections };
  const ordo = isFullText ? [] : readOrdoLines(texts);
  const parts = [
    ...buildPart(context, 'prelude', composed.prelude),
    ...buildOrdinaryParts(context, ordo, assembleScript(context, ordo)),
    ...buildPart(context, 'post-missam', composed.postMissam),
  ];
  const added = describeRecorder(context.reader.decisions.recorder);
  const explanation = {
    steps: [...own.steps, ...added.steps],
    decisions: [...own.decisions, ...added.decisions],
  };
  return { date, massNumber, file, isFullText, parts, explanation };
}

/**
 * Valeur de chaque appel hors des dix propres, avant tout autre développement : ce que `expand` rend à DO.
 * Sert à la comparaison.
 * @param plan Plan de la messe du jour.
 * @param massNumber Numéro de la messe.
 * @param tokens Appels (« &Gloria », « $Per Dominum »), points ôtés.
 * @param data Instantané du calendrier.
 * @param texts Lecture des textes de la base.
 * @param settings Politique et options imposées.
 * @returns Appel → texte, vide si l'appel ne donne rien.
 */
export function readOrdinaryCalls(
  plan: MassPlan,
  massNumber: number,
  tokens: readonly string[],
  data: CalendarData,
  texts: TextLookup,
  settings: EngineSettings,
): ReadonlyMap<string, string> {
  const context = { ...createOrdinaryContext(plan, massNumber, data, texts, settings), propers: [] };
  return new Map(tokens.map((token) => [token, readCallText(context, token).text]));
}
