// Composition des propres sur un instantané de test (lot P13). Les mêmes sections servent d'en-têtes au
// calendrier et de textes à la lecture (`TextLookup` en mémoire, écrit ici : le moteur ne dépend pas de
// content-reader, même en test). Textes de remplissage (« Textus primus »…), aucun texte liturgique.
import type { FileId, StoredVariant, TextDomain, TextLookup } from '@vigilia/content-schema';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { composeMass, type ComposedMass } from '../../src/mass/compose-mass.ts';
import { planMass, type MassPlan } from '../../src/mass/mass-plan.ts';
import { parseEngineSettings, type EngineSettingsInput } from '../../src/settings.ts';
import { createTestCalendarData, type TestCalendarInput, type TestHeader } from './calendar-data.ts';
import { CLASS_COMMENT } from './liturgical-day.ts';
import { PREFATIONES_HEADERS } from './mass-plan.ts';

/** Prières de l'Ordo lues par la composition (remplissage). */
export const PRAYERS: readonly TestHeader[] = [
  { domain: 'missa', file: 'Ordo/Prayers', section: 'Oremus', text: 'v. Oremus fictum.' },
  {
    domain: 'missa',
    file: 'Ordo/Prayers',
    section: 'Flectamus',
    text: 'V. Flectamus fictum.\nR. Levate fictum.',
  },
  {
    domain: 'missa',
    file: 'Ordo/Prayers',
    section: 'Dominus vobiscum',
    text: 'V. Dominus fictus.\nR. Et cum fictus.',
  },
];

/**
 * Lecture des textes en mémoire : variantes dans l'ordre donné, latin seulement.
 * @param headers Sections (domaine, fichier, section, texte, condition).
 */
export function createTestTextLookup(headers: readonly TestHeader[]): TextLookup {
  const toVariant = (header: TestHeader): StoredVariant => ({
    variantCondition: header.condition ?? '',
    text: header.text,
    isDayDependent: header.isDayDependent ?? false,
  });
  return {
    findVariants: (domain: TextDomain, file: FileId, section: string, language: string) =>
      language !== 'la'
        ? []
        : headers
            .filter((h) => h.domain === domain && h.file === file && h.section === section)
            .map(toVariant),
    hasFile: (domain: TextDomain, file: FileId) =>
      headers.some((h) => h.domain === domain && h.file === file),
  };
}

/** Plan et propres d'une messe de test. */
export type TestComposedMass = { readonly plan: MassPlan; readonly mass: ComposedMass };

/**
 * Compose la messe n d'un jour de test.
 * @param date Date « AAAA-MM-JJ ».
 * @param input Instantané : ses en-têtes servent aussi de textes (prières et préfaces ajoutées).
 * @param settings Politique (`divinum-officium` par défaut).
 * @param massNumber Numéro de la messe (1 par défaut).
 */
export function composeTestMass(
  date: string,
  input: TestCalendarInput,
  settings: EngineSettingsInput = {},
  massNumber = 1,
): TestComposedMass {
  const headers = [...PREFATIONES_HEADERS, ...PRAYERS, ...(input.headers ?? [])];
  const data = createTestCalendarData({ ...input, headers, comment: { ...CLASS_COMMENT, ...input.comment } });
  const engineSettings = parseEngineSettings({ policy: 'divinum-officium', ...settings });
  const plan = planMass(parseCivilDate(date), data, engineSettings);
  const mass = composeMass(plan, massNumber, data, createTestTextLookup(headers), engineSettings);
  return { plan, mass };
}

/**
 * Texte d'une section composée.
 * @param composed Messe composée.
 * @param section Section.
 */
export function readComposedSection(composed: TestComposedMass, section: string): string | undefined {
  return composed.mass.sections.find((item) => item.section === section)?.text;
}

/**
 * Sections d'un fichier de la messe (`missa`).
 * @param file Fichier.
 * @param sections Section → texte.
 */
export function missaSections(file: string, sections: Readonly<Record<string, string>>): TestHeader[] {
  return Object.entries(sections).map(([section, text]) => ({ domain: 'missa', file, section, text }));
}
