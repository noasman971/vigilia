// Une heure de bout en bout, sans base : d'une date à l'heure composée, avec l'office que le moteur choisit. Instantané
// de test, textes de remplissage. Complies de chaque jour, sur la base : `test-content/compute-hour.test.ts` de
// liturgy-cli ; face à Divinum Officium : `npm run liturgie:heures`.
import { describe, expect, it } from 'vitest';
import { computeHourOffice } from '../../src/concurrence/hour-office.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { composeHour } from '../../src/office/compose-hour.ts';
import { computeHour, openHourContext, type HourInput } from '../../src/office/compute-hour.ts';
import type { ComposedHour } from '../../src/office/office-types.ts';
import { createTestCalendarData } from '../support/calendar-data.ts';
import { TEST_LABELS, TEST_TEMPLATES } from '../support/hour-context.ts';
import { saintsOf } from '../support/hour-office.ts';
import { CLASS_COMMENT, officeHeaders } from '../support/liturgical-day.ts';
import { createTestTextLookup } from '../support/mass-texts.ts';
import { TEST_PRAYERS } from '../support/office-prayers.ts';
import { officeSections } from '../support/office-texts.ts';

// Mercredi 8 juillet 2026 : une fête simple, veille d'une fête de Ire classe. Chacune écrit ses heures en entier.
const HEADERS = [
  ...TEST_TEMPLATES,
  ...TEST_LABELS,
  ...TEST_PRAYERS,
  ...officeHeaders('Tempora/Pent06-3', 'Feria quarta;;Feria;;1'),
  ...officeHeaders('Tempora/Pent06-4', 'Feria quinta;;Feria;;1'),
  ...officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex;;3'),
  ...officeHeaders('Sancti/07-09', 'S. Majoris;;Duplex I classis;;6'),
  ...officeSections('Sancti/07-08', {
    'Special Laudes 2': 'Hodie fictum.',
    'Special Completorium': 'Hodie.',
  }),
  ...officeSections('Sancti/07-09', { 'Special Laudes 2': 'Cras.', 'Special Completorium': 'Cras fictum.' }),
];
const INPUT: HourInput = {
  data: createTestCalendarData({
    headers: HEADERS,
    fixedEntries: saintsOf('Sancti/07-08', 'Sancti/07-09'),
    comment: CLASS_COMMENT,
  }),
  texts: createTestTextLookup(HEADERS),
  settings: { policy: 'divinum-officium', overrides: {} },
};
const DATE = parseCivilDate('2026-07-08');

const listTexts = ({ parts }: ComposedHour): readonly string[] =>
  parts.flatMap(({ blocks }) =>
    blocks.flatMap(({ items }) => items.map((item) => ('text' in item ? item.text.trim() : item.kind))),
  );

describe('computeHour', () => {
  it('le matin, les textes de l’office du jour ; le soir, ceux du lendemain qui l’emporte', () => {
    const lauds = computeHour(DATE, 'lauds', INPUT);
    expect(lauds.office).toMatchObject({ kind: 'day', hour: 'lauds', file: 'Sancti/07-08', side: 2 });
    expect(listTexts(lauds)).toEqual(['Hodie fictum.']);
    const compline = computeHour(DATE, 'compline', INPUT);
    expect(compline.office).toMatchObject({ date: DATE, file: 'Sancti/07-09', side: 1, dayOfWeek: 3 });
    expect(listTexts(compline)).toEqual(['Cras fictum.']);
  });

  it('explications : le choix de l’office dans l’office, les textes dans l’heure', () => {
    const { office, explanation } = computeHour(DATE, 'compline', INPUT);
    const rulesOf = (steps: typeof explanation.steps) => steps.map(({ ruleId }) => ruleId);
    expect(rulesOf(office.explanation.steps)).toContain('concurrence.first-class-next');
    expect(rulesOf(explanation.steps).filter((rule) => rule.startsWith('concurrence.'))).toEqual([]);
    expect(rulesOf(explanation.steps).length).toBeGreaterThan(0);
  });

  it('un gabarit absent de la base : une erreur, pas une heure vide', () => {
    expect(() => computeHour(DATE, 'terce', INPUT)).toThrow(/^Gabarit absent ou vide : /u);
  });

  it('pas de lendemain le 31 décembre 4099', () => {
    expect(() => computeHour(parseCivilDate('4099-12-31'), 'compline', INPUT)).toThrow(RangeError);
  });
});

describe('openHourContext', () => {
  const office = computeHourOffice(DATE, 'compline', INPUT.data, INPUT.settings);

  it('réglages et récitant tels qu’on les donne ; laïc par défaut', () => {
    const settings = { policy: 'current', overrides: {} } as const;
    expect(openHourContext(office, INPUT)).toMatchObject({
      office,
      settings: INPUT.settings,
      isPriest: false,
    });
    expect(openHourContext(office, { ...INPUT, settings, isPriest: true })).toMatchObject({
      settings,
      isPriest: true,
    });
  });

  it('un carnet neuf à chaque appel : composer deux fois ne double pas l’explication', () => {
    const [first, second] = [openHourContext(office, INPUT), openHourContext(office, INPUT)].map((context) =>
      composeHour(context),
    );
    expect(second).toEqual(first);
    expect(first).toEqual(computeHour(DATE, 'compline', INPUT));
  });
});
