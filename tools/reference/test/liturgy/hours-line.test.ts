// Lecteur des lignes de l'oracle des heures : textes retrouvés, empreintes contrôlées, format strict.
import { describe, expect, test } from 'vitest';
import {
  createHoursLineReader,
  separateMergedSections,
  type OracleHour,
  type OracleHourSection,
} from '../../src/liturgy/hours-line.ts';
import { createHour, createHourContent, serializeHours } from './hours-fixtures.ts';

function readAll(lines: readonly string[]): OracleHour[] {
  const reader = createHoursLineReader();
  return lines.flatMap((line) => reader.readLine(line) ?? []);
}

const MATINS = createHour({
  hour: 'Matutinum',
  commemorations: null,
  content: createHourContent({
    invitatory: 'Invitatorium fictum.',
    absolutions: ['Absolutio ficta.'],
    benedictions: ['Benedictio prima ficta.', 'Benedictio secunda ficta.'],
    preces: ['Preces fictae.'],
    nocturns: [{ psalmody: 'Psalmodia ficta.', versicle: null }],
    lessons: [
      { number: 1, lesson: 'Lectio ficta.', responsory: 'Responsorium fictum.', hasTeDeum: false },
      { number: 2, lesson: 'Lectio altera ficta.', responsory: null, hasTeDeum: true },
    ],
  }),
});

describe('createHoursLineReader', () => {
  test('rend chaque heure avec ses textes, y compris un texte défini une seule fois pour deux heures', () => {
    const hours = [MATINS, createHour(), createHour({ date: '2026-02-04' })];
    const lines = serializeHours(hours);
    expect(readAll(lines)).toEqual(hours);
    expect(lines.filter((line) => line.includes('Collecta ficta.'))).toHaveLength(1);
  });

  test('refuse une empreinte citée avant sa définition', () => {
    const lines = serializeHours([createHour()]);
    expect(() => readAll([lines.at(-1)!, ...lines.slice(0, -1)])).toThrow(/citée avant sa définition/u);
  });

  test('refuse un texte qui n’est pas celui de son empreinte', () => {
    const [first, ...rest] = serializeHours([createHour()]);
    const changed = JSON.stringify({ ...JSON.parse(first!), text: 'Alius textus.' });
    expect(() => readAll([changed, ...rest])).toThrow(/n'est pas l'empreinte de son texte/u);
  });

  test('refuse un JSON illisible, un autre schéma, un champ inconnu et une heure inconnue', () => {
    const line = serializeHours([createHour()]).at(-1)!;
    const change = (fields: object): string => JSON.stringify({ ...JSON.parse(line), ...fields });
    const read = (source: string) => () => createHoursLineReader().readLine(source);
    expect(read('{')).toThrow(/JSON illisible/u);
    expect(read(change({ schema: 3 }))).toThrow(/invalide/u);
    expect(read(change({ inconnu: 1 }))).toThrow(/invalide/u);
    expect(read(change({ hour: 'Lucernarium' }))).toThrow(/invalide/u);
  });
});

describe('separateMergedSections : une étiquette au milieu d’une unité affichée', () => {
  const FIRST: OracleHourSection = {
    label: 'Prima ficta',
    comment: null,
    script: 'Linea ficta.\n$Prex',
    display: '<<Prima ficta>> \n\nLinea ficta.\nPrex.\n<<Altera ficta>> \n\nVox.\nTextus.',
    calls: [
      { call: '$Prex', text: 'Prex.' },
      { call: '&voca', text: 'Vox.' },
    ],
  };
  const SECOND: OracleHourSection = {
    label: 'Altera ficta',
    comment: null,
    script: '&voca\nTextus.',
    display: null,
    calls: [],
  };

  test('chaque section retrouve son texte et ses appels', () => {
    expect(separateMergedSections([FIRST, SECOND])).toEqual({
      sections: [
        { ...FIRST, display: '<<Prima ficta>> \n\nLinea ficta.\nPrex.', calls: [FIRST.calls[0]] },
        { ...SECOND, display: '<<Altera ficta>> \n\nVox.\nTextus.', calls: [FIRST.calls[1]] },
      ],
      separatedCount: 1,
    });
  });

  test('trois sections dans un même bloc : deux coupes', () => {
    const third = { ...SECOND, label: 'Tertia ficta', script: 'Finis.', calls: [] };
    const first = { ...FIRST, display: `${FIRST.display}\n<<Tertia ficta>> \n\nFinis.` };
    const second = { ...SECOND };
    const { sections, separatedCount } = separateMergedSections([first, second, third]);
    expect(separatedCount).toBe(2);
    expect(sections.map(({ display }) => display?.split('\n').at(-1))).toEqual([
      'Prex.',
      'Textus.',
      'Finis.',
    ]);
  });

  test.each<[string, readonly OracleHourSection[]]>([
    ['rien à couper', [FIRST, { ...SECOND, display: 'Textus.' }]],
    ['section vide', [FIRST, { ...SECOND, script: null }]],
    ['étiquette absente du bloc', [{ ...FIRST, display: 'Linea ficta.' }, SECOND]],
    ['étiquette deux fois', [{ ...FIRST, display: `${FIRST.display}\n<<Altera ficta>>` }, SECOND]],
    ['appels qui ne se retrouvent pas', [{ ...FIRST, calls: [] }, SECOND]],
  ])('%s : rien ne bouge', (_name, sections) => {
    expect(separateMergedSections(sections)).toEqual({ sections, separatedCount: 0 });
  });

  test('le lecteur coupe, et compte', () => {
    const reader = createHoursLineReader();
    const hours = serializeHours([createHour({ sections: [FIRST, SECOND] }), createHour()]).flatMap(
      (line) => reader.readLine(line) ?? [],
    );
    expect(hours.map(({ sections }) => sections.map(({ display }) => display !== null))).toEqual([
      [true, true],
      [true],
    ]);
    expect(reader.countSeparatedHeadings()).toBe(1);
  });
});
