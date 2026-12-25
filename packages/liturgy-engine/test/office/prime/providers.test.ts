// Script de Prime : les lignes que DO aurait avant de les développer, par titre du gabarit.
import { describe, expect, test } from 'vitest';
import { composeHour } from '../../../src/office/compose-hour.ts';
import type { HourSectionContent } from '../../../src/office/hour-provider.ts';
import { HOUR_PROVIDERS } from '../../../src/office/hour-parts.ts';
import { PRIME_PROVIDERS } from '../../../src/office/prime/providers.ts';
import { describeMoon } from '../../../src/office/prime/martyrology.ts';
import { createTestHourContext } from '../../support/hour-context.ts';
import { officeSections } from '../../support/office-texts.ts';
import { createTestPrime } from '../../support/prime.ts';

/** Parties d'une section, et leurs lignes. */
const readSection = ({ parts }: HourSectionContent) =>
  parts.map(({ key, blocks }) => [
    key,
    ...blocks.flatMap(({ items }) => items.map((item) => ('text' in item ? item.text : `<${item.kind}>`))),
  ]);

const HEADERS = [
  ...officeSections('Martyrologium/07-08', { Titulus: 'Titulus fictus', Martyrologium: 'Elogium.' }),
  ...officeSections('Psalterium/Common/Prayers', { Conclmart: 'V. Finis.' }),
];

describe('table de Prime', () => {
  test('ses titres ; l’hymne et les psaumes viennent des petites heures', () => {
    expect(Object.keys(PRIME_PROVIDERS)).toEqual(['prime']);
    expect(Object.keys(PRIME_PROVIDERS.prime)).toEqual([
      'Capitulum Responsorium Versus',
      'Martyrologium',
      'Lectio brevis',
    ]);
    expect(HOUR_PROVIDERS.prime).toMatchObject(PRIME_PROVIDERS.prime);
  });

  test('capitule, répons bref et verset, séparés par « _ »', () => {
    const provide = PRIME_PROVIDERS.prime['Capitulum Responsorium Versus'];
    expect(readSection(provide(createTestPrime({ rule: 'Doxology=Nat' })))).toEqual([
      ['chapter', '!1 Fict 1:17\nv. Capitulum fictum.\n$Deo gratias'],
      [
        'short-responsory',
        '_\nR.br. Ficta, * Pars.\nR. Ficta, * Pars.\nV. Versus Nat.\nR. Pars.\n&Gloria1\nR. Ficta, * Pars.',
      ],
      ['versicle', '_\nV. Unus.\nR. Alter.'],
    ]);
  });

  test('martyrologe : ses parenthèses se prient, dans la table comme dans l’heure composée', () => {
    const texts = [
      ...officeSections('Martyrologium/07-08', {
        Titulus: 'Titulus fictus',
        Martyrologium: 'Elogium (ut fictus scribit).',
      }),
      ...officeSections('Martyrologium/Mobile', { 'Pent06-3': 'Annuntiatio (ficta).' }),
      ...officeSections('Psalterium/Common/Prayers', { Conclmart: 'V. Finis.' }),
    ];
    const { parts } = PRIME_PROVIDERS.prime.Martyrologium(createTestPrime({ headers: texts }));
    const items = parts.flatMap(({ blocks }) => blocks.flatMap((block) => block.items));
    expect(items.map((item) => (item.kind === 'script' ? item.parentheses : item.kind))).toEqual([
      'said',
      'said',
      'said',
      'said',
    ]);

    const composed = composeHour(createTestHourContext({ office: { hour: 'prime' }, texts }));
    const martyrology = composed.parts.find(({ key }) => key === 'martyrology')!;
    const withParentheses = martyrology.blocks
      .flatMap((block) => block.items)
      .flatMap((item) => (item.kind === 'text' && item.text.includes('(') ? [item.parentheses] : []));
    expect(withParentheses).toEqual(['said', 'said']);
  });

  test('martyrologe et leçon brève', () => {
    const context = createTestPrime({ headers: HEADERS });
    const moon = describeMoon({ year: 2026, month: 7, day: 8 });
    expect(readSection(PRIME_PROVIDERS.prime.Martyrologium(context))).toEqual([
      ['martyrology', `v. Titulus fictus ${moon}\n`, 'r. Elogium.', 'V. Finis.'],
    ]);
    expect(readSection(PRIME_PROVIDERS.prime['Lectio brevis'](context))).toEqual([
      ['short-lesson', '$benedictio Prima\n!Fict 2:2\nv. Lectio Per Annum.\n$Tu autem'],
    ]);
  });
});
