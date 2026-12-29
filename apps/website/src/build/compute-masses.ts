/** Messes du site : le latin vient du moteur, les traductions des fichiers de contenu. */
import type { CalendarData, TextLookup } from '@vigilia/content-reader';
import {
  composeMass,
  DEFAULT_ENGINE_SETTINGS,
  formatCivilDate,
  planMass,
  type CivilDate,
} from '@vigilia/liturgy-engine';
import { splitMassText, type FindPrayer, type MassLine } from '../content/mass-lines.ts';
import type { SiteMass } from '../content/site-content.ts';
import type { MassText } from './content-files.ts';

/** Prières que nomment les jetons du propre. */
const createPrayerFinder =
  (texts: TextLookup): FindPrayer =>
  (name) =>
    texts.findVariants('missa', 'Ordo/Prayers', name, 'la')[0]?.text ?? null;

/**
 * Messes d'un jour, dans l'ordre du moteur.
 * @param translations Messes traduites, par identifiant.
 */
export function computeMasses(
  date: CivilDate,
  data: CalendarData,
  texts: TextLookup,
  translations: ReadonlyMap<string, MassText> = new Map(),
): SiteMass[] {
  const plan = planMass(date, data, DEFAULT_ENGINE_SETTINGS);
  const findPrayer = createPrayerFinder(texts);
  return plan.masses.map(({ massNumber, choice, rankLine }) => {
    const composed = composeMass(plan, massNumber, data, texts, DEFAULT_ENGINE_SETTINGS);
    const id = `${formatCivilDate(date)}${plan.masses.length > 1 ? `-${massNumber}` : ''}`;
    const translated = translations.get(id);
    const parts = [composed.prelude, ...composed.sections, composed.postMissam].flatMap(
      (part): [string, readonly MassLine[]][] => {
        if (part?.text == null) return [];
        const lines = translated?.latin?.[part.section] ?? splitMassText(part.text, findPrayer);
        return lines.length === 0 ? [] : [[part.section, lines]];
      },
    );
    return {
      id,
      label: translated?.about ?? null,
      choice,
      title: rankLine?.title.trim() ?? '',
      sections: parts,
      french: translated?.francais ?? {},
    };
  });
}
