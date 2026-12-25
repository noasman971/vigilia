// Lecteur des lignes de l'oracle des heures : textes retrouvés, empreintes contrôlées, format strict.
import { describe, expect, test } from 'vitest';
import { createHoursLineReader, type OracleHour } from '../../src/liturgy/hours-line.ts';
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
