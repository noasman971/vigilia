// Textes d'une heure pour les tests sans base (phase 5, lot L4) : un jour simple, à compléter, et des fichiers de
// l'office de remplissage. Aucun texte liturgique.
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import type { OfficeTextDay } from '../../src/office/texts/office-day.ts';
import { createOfficeTexts, type OfficeTexts } from '../../src/office/texts/office-texts.ts';
import type { DecisionContext } from '../../src/rubric-decisions/apply-decision.ts';
import { createDecisionContext, createTestCalendarData, type TestHeader } from './calendar-data.ts';
import { createTestTextLookup } from './mass-texts.ts';

/** Fichier de l'office lu par défaut comme gagnant. */
export const TEST_OFFICE_FILE = 'Sancti/07-07';

/** Mardi 7 juillet 2026 à Laudes, une fête sans commun ni mémoire. */
export const TEST_OFFICE_DAY: OfficeTextDay = {
  date: parseCivilDate('2026-07-07'),
  dayOfWeek: 2,
  hour: 'lauds',
  side: 2,
  week: 'Pent06',
  monthWeek: null,
  file: TEST_OFFICE_FILE,
  title: 'S. Ficti Confessoris Duplex',
  rule: '',
  commune: null,
  commemorated: null,
  commemorationTitle: '',
  scriptureFile: null,
  votive: 'Hodie',
};

/** Marque d'une section dont le texte dépend du jour (condition ou renvoi). */
const DAY_DEPENDENT_TEXT = /^\(|^@/mu;

/**
 * Sections d'un fichier de l'office ; un texte à condition ou à renvoi est lu comme dépendant du jour.
 * @param file Fichier.
 * @param sections Section → texte.
 */
export function officeSections(file: string, sections: Readonly<Record<string, string>>): TestHeader[] {
  return Object.entries(sections).map(([section, text]) => ({
    domain: 'horas',
    file,
    section,
    text,
    isDayDependent: DAY_DEPENDENT_TEXT.test(text),
  }));
}

/**
 * Textes d'une heure.
 * @param headers Sections de l'office.
 * @param day Ce qui change du jour par défaut.
 * @param decisions Réglages et carnet ; politique de fidélité par défaut.
 */
export function createTestOfficeTexts(
  headers: readonly TestHeader[],
  day: Partial<OfficeTextDay> = {},
  decisions: DecisionContext = createDecisionContext(),
): OfficeTexts {
  // Noms des semaines et des mois : lus par le calendrier et par les textes, comme dans la base.
  const comment = headers.filter(({ file }) => file === 'Psalterium/Comment');
  return createOfficeTexts(
    { ...TEST_OFFICE_DAY, ...day },
    {
      data: createTestCalendarData({
        headers,
        comment: Object.fromEntries(comment.map(({ section, text }) => [section, text])),
      }),
      texts: createTestTextLookup(headers),
      decisions,
    },
  );
}
