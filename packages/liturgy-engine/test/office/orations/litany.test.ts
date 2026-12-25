// Litanies des saints à Laudes (lot L11 ; docs/office.md, 8.3) : trois paragraphes, sans l'étiquette de la base.
import { describe, expect, test } from 'vitest';
import { composeHour } from '../../../src/office/compose-hour.ts';
import { officeSections } from '../../support/office-texts.ts';
import { createOrationContext, listSources, readParts } from '../../support/orations.ts';

const LITANY = officeSections('Psalterium/Special/Preces', {
  Litania:
    '#Litaniæ\nv. Invocatio ficta.\nResponsum fictum.\n\n$Pater fictum\n_\nV. Versus fictus.\n\n!Oratio\nv. Oratio ficta.',
});

describe('litanies', () => {
  test('étiquette ôtée, un paragraphe par partie', () => {
    const parts = readParts(createOrationContext({ texts: LITANY }), { title: 'Litaniæ' });
    expect(parts).toEqual({
      litany: [
        'v. Invocatio ficta.\nResponsum fictum.',
        '$Pater fictum\n_\nV. Versus fictus.',
        '!Oratio\nv. Oratio ficta.',
      ],
    });
  });

  test('chaque paragraphe a la section des litanies pour source (ADR 0010, 3.2, point 6)', () => {
    const own = [['Psalterium/Special/Preces [Litania]']];
    expect(listSources(createOrationContext({ texts: LITANY }), { title: 'Litaniæ' })).toEqual({
      litany: [own, own, own],
    });
  });

  test('section absente : une absence, jamais une partie vide', () => {
    expect(readParts(createOrationContext(), { title: 'Litaniæ' })).toEqual({
      litany: ['<Psalterium/Special/Preces [Litania]>'],
    });
  });

  test('le 25 avril, `composeHour` les met après la conclusion de Laudes', () => {
    const context = createOrationContext({
      date: '2026-04-25',
      office: { week: 'Pasc2', dayOfWeek: 6 },
      sections: { Oratio: 'v. Oratio diei.' },
      texts: LITANY,
    });
    const { parts } = composeHour(context);
    expect(parts.slice(-2).map(({ key, isAssembled }) => [key, isAssembled])).toEqual([
      ['conclusion', true],
      ['litany', true],
    ]);
    expect(parts.at(-1)?.blocks).toHaveLength(3);
  });
});
