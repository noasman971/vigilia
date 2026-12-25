// L'exemple du contrat des fournisseurs (`liturgy-engine/src/office/hour-provider.ts`), pour le confronter à Divinum
// Officium : le même code, mot pour mot (le test le vérifie), et le jour des preces pris dans l'oracle, puisque le lot L10
// ne le calcule pas encore. Import par le chemin, le temps de la piste.
import {
  createOmittedPart,
  createPart,
  createScriptItem,
  type HourProviders,
  type HourSectionProvider,
} from '../../../../packages/liturgy-engine/src/office/hour-provider.ts';
import { readFileText } from '../../../../packages/liturgy-engine/src/office/texts/office-texts.ts';
import type { HourContext } from '../../../../packages/liturgy-engine/src/office/office-types.ts';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';

/**
 * Fournisseur de l'exemple.
 * @param oracle Heure de l'oracle : dit si les preces se disent.
 */
export function createExampleProviders(oracle: OracleHour): HourProviders {
  const areFerialPrecesSaid = ({ office }: HourContext): boolean =>
    office.kind === 'day' &&
    (oracle.sections.find(({ label }) => label === 'Preces Feriales')?.script ?? '') !== '';

  const readPreces: HourSectionProvider = (context) => {
    if (!areFerialPrecesSaid(context)) return { parts: [createOmittedPart('preces', 'season', ['260'])] };
    const [file, section] = ['Psalterium/Special/Major Special', 'Preces feriales Laudes'];
    const preces = createScriptItem(readFileText(context.texts, file, section), file, section);
    return { parts: [createPart('preces', [preces])], progress: { hasPreces: true } };
  };
  return { lauds: { 'Preces Feriales': readPreces } };
}
