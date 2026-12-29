// Petit Office sans base (phase 5, lot L16) : ses quatre formulaires et le commun de la Vierge, réduits à leurs en-têtes, et
// l'office du jour d'où il part. Les mots de [Rule] et les noms de sections sont ceux de Divinum Officium ; le reste est de
// remplissage.
import type { HourOffice, LittleOffice } from '../../src/office/office-types.ts';
import { computeLittleOffice } from '../../src/office/little-office/little-office.ts';
import type { EngineSettings } from '../../src/settings.ts';
import { createTestCalendarData, type TestHeader } from './calendar-data.ts';
import { createTestHourContext, type TestHour } from './hour-context.ts';
import { officeSections } from './office-texts.ts';

const ORDINARY_RULE = [
  'ex C11;',
  'Votive nocturn',
  'Feria Te Deum',
  '(sed tempore post septuagesimam)',
  'no Te Deum',
].join('\n');

/** En-têtes des formulaires : C12A, C12N et C12Q ne nomment pas leur commun, comme dans la base. */
export const LITTLE_OFFICE_HEADERS: readonly TestHeader[] = [
  ...officeSections('Commune/C11', { Rank: 'In Festis fictis', Rule: 'Psalmi Dominica\nAntiphonas horas' }),
  ...officeSections('Commune/C12', { Officium: 'Parvum fictum', Rank: 'x;;Simplex;;1;;ex C11' }),
  ...officeSections('Commune/C12A', { Officium: 'Parvum Adventus', Rank: 'x;;Simplex;;1' }),
  ...officeSections('Commune/C12N', { Officium: 'Parvum Nativitatis', Rank: 'x;;Simplex;;1' }),
  ...officeSections('Commune/C12Q', { Officium: 'Parvum Quadragesimæ', Rank: 'x;;Simplex;;1' }),
  ...['Commune/C12', 'Commune/C12N'].map((file) => ({
    ...({ domain: 'horas', file, section: 'Rule' } as const),
    text: ORDINARY_RULE,
    isDayDependent: true,
  })),
  ...officeSections('Commune/C12A', { Rule: 'Votive nocturn\nno Te Deum' }),
  ...officeSections('Commune/C12Q', { Rule: 'Votive nocturn\nno Te Deum' }),
];

const DATA = createTestCalendarData({ headers: LITTLE_OFFICE_HEADERS });

/** Politique de fidélité. */
const FIDELITY: EngineSettings = { policy: 'divinum-officium', overrides: {} };

/** Office du jour d'où part un Petit Office de test ; sans rien dire, une fête le mardi 7 juillet 2026, à Laudes. */
export type TestDay = Pick<
  TestHour,
  'office' | 'date' | 'commune' | 'rule' | 'commemorationRule' | 'scriptureRule'
>;

/**
 * Petit Office d'un office du jour de test.
 * @param given Ce qui change de l'office du jour.
 * @param settings Réglages ; politique de fidélité par défaut.
 */
export function computeTestLittleOffice(given: TestDay = {}, settings = FIDELITY): LittleOffice {
  return computeLittleOffice(createTestHourContext(given).office as HourOffice, DATA, settings);
}

/** Règles notées, sans leur préfixe. */
export const listLittleOfficeRules = ({
  explanation,
}: Pick<LittleOffice, 'explanation'>): readonly string[] =>
  explanation.steps.map(({ ruleId }) => ruleId.replace(/^littleoffice\./, ''));
