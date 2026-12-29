// Une heure du Petit Office de bout en bout (lot L16), sans base : d'une date à l'heure composée. Sur la base :
// `test-content/little-office.test.ts` de liturgy-cli.
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { computeHour, type HourInput } from '../../../src/office/compute-hour.ts';
import {
  computeLittleOfficeHour,
  openLittleOfficeContext,
} from '../../../src/office/little-office/little-office-hour.ts';
import type { ComposedHour, LittleOffice } from '../../../src/office/office-types.ts';
import { createTestCalendarData } from '../../support/calendar-data.ts';
import { TEST_LABELS, TEST_TEMPLATES } from '../../support/hour-context.ts';
import { saintsOf } from '../../support/hour-office.ts';
import { CLASS_COMMENT, officeHeaders } from '../../support/liturgical-day.ts';
import { LITTLE_OFFICE_HEADERS } from '../../support/little-office.ts';
import { createTestTextLookup } from '../../support/mass-texts.ts';
import { TEST_PRAYERS } from '../../support/office-prayers.ts';
import { officeSections } from '../../support/office-texts.ts';

// Mercredi 8 juillet 2026 : une fête simple, qui écrit elle aussi ses Complies en entier.
const HEADERS = [
  ...TEST_TEMPLATES,
  ...TEST_LABELS,
  ...TEST_PRAYERS,
  ...LITTLE_OFFICE_HEADERS,
  ...officeHeaders('Tempora/Pent06-3', 'Feria quarta;;Feria;;1'),
  ...officeHeaders('Tempora/Pent06-4', 'Feria quinta;;Feria;;1'),
  ...officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex;;3'),
  ...officeSections('Sancti/07-08', { 'Special Completorium': 'Hodie.' }),
  ...officeSections('Commune/C12', {
    'Special Completorium': "Parvum.\n#Oratio\n&special('Oratio Completorium', 'Latin')",
    'Oratio Completorium': 'Oratio parva.',
  }),
];
const INPUT: HourInput = {
  data: createTestCalendarData({
    headers: HEADERS,
    fixedEntries: saintsOf('Sancti/07-08'),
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

describe('computeLittleOfficeHour', () => {
  it('compose le formulaire, à côté de l’office du jour qui ne change pas', () => {
    const before = computeHour(DATE, 'compline', INPUT);
    const hour = computeLittleOfficeHour(DATE, 'compline', INPUT);
    expect(hour.office).toMatchObject({ kind: 'little-office', file: 'Commune/C12', hour: 'compline' });
    expect(listTexts(hour)).toEqual(['Parvum.', 'Oratio parva.']);
    expect(hour.parts.map(({ title }) => title)).toEqual([null, 'Oratio']);
    expect(computeHour(DATE, 'compline', INPUT)).toEqual(before);
    expect(listTexts(before)).toEqual(['Hodie.']);
  });

  it('explications : le formulaire dans l’office, les textes dans l’heure', () => {
    const { office, explanation } = computeLittleOfficeHour(DATE, 'compline', INPUT);
    const rulesOf = (steps: typeof explanation.steps) => steps.map(({ ruleId }) => ruleId);
    expect(rulesOf(office.explanation.steps)[0]).toBe('littleoffice.ordinary-formulary');
    expect(rulesOf(explanation.steps)).toContain('hour.whole-hour-written');
  });

  it('pas de lendemain le 31 décembre 4099', () => {
    expect(() => computeLittleOfficeHour(parseCivilDate('4099-12-31'), 'compline', INPUT)).toThrow(
      RangeError,
    );
  });
});

describe('openLittleOfficeContext', () => {
  const office = computeLittleOfficeHour(DATE, 'compline', INPUT).office as LittleOffice;

  it('textes sous le titre du formulaire, sans mémoire ni Écriture, avec le commun de la Vierge', () => {
    expect(openLittleOfficeContext(office, INPUT).texts.day).toMatchObject({
      title: 'Parvum fictum',
      votive: 'C12',
      file: 'Commune/C12',
      commune: { type: 'ex', file: 'Commune/C11' },
      commemorated: null,
      commemorationTitle: '',
      scriptureFile: null,
    });
  });

  it('réglages et récitant tels qu’on les donne ; laïc par défaut ; un carnet neuf à chaque ouverture', () => {
    const settings = { policy: 'current', overrides: {} } as const;
    expect(openLittleOfficeContext(office, { ...INPUT, settings, isPriest: true })).toMatchObject({
      isPriest: true,
      settings,
    });
    const first = openLittleOfficeContext(office, INPUT);
    expect(first.isPriest).toBe(false);
    expect(openLittleOfficeContext(office, INPUT).reader.decisions.recorder).not.toBe(
      first.reader.decisions.recorder,
    );
  });
});
