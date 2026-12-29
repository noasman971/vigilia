// Lecteur de la sortie `ordinary` : définitions, prières, messes. Textes de remplissage.
import { describe, expect, it } from 'vitest';
import type { OrdinaryOutputLine } from '../../src/liturgy/oracle-line.ts';
import {
  computeShortFingerprint,
  createOrdinaryLineReader,
  isOrdinaryDefinition,
  isOrdinaryPrayers,
} from '../../src/liturgy/ordinary-output.ts';
import { createOrdinaryLines, toCanonicalJson } from './oracle-fixtures.ts';

const LINES = createOrdinaryLines({ '$Oratio ficta': 'Textus.' }, [
  { date: '2030-01-01', script: 'Primus.\n&ficta', calls: { '&ficta': 'Álter.' } },
  { date: '2030-01-01', massNumber: 2, script: 'Primus.\n&ficta', calls: {}, finalText: ['Textus.'] },
]);

function readAll(lines: readonly OrdinaryOutputLine[]) {
  const reader = createOrdinaryLineReader();
  const masses = lines.map((line) => reader.readLine(toCanonicalJson(line))).filter((mass) => mass !== null);
  return { masses, prayers: reader.readPrayers() };
}

describe('createOrdinaryLineReader', () => {
  it('retrouve chaque texte par son empreinte ; une définition ou les prières ne sont pas des messes', () => {
    const { masses, prayers } = readAll(LINES);
    expect(prayers).toEqual(new Map([['$Oratio ficta', 'Textus.']]));
    expect(masses).toEqual([
      {
        date: '2030-01-01',
        massNumber: 1,
        script: 'Primus.\n&ficta',
        calls: new Map([['&ficta', 'Álter.']]),
        finalText: null,
      },
      {
        date: '2030-01-01',
        massNumber: 2,
        script: 'Primus.\n&ficta',
        calls: new Map(),
        finalText: ['Textus.'],
      },
    ]);
  });

  it('refuse un texte cité avant sa définition, et une définition dont le texte a changé', () => {
    expect(() => readAll(LINES.filter((line) => 'date' in line))).toThrow(/avant sa définition/u);
    const altered = LINES.map((line) =>
      'define' in line ? { ...line, text: `${line.text} Addita.` } : line,
    );
    expect(() => readAll(altered)).toThrow(/n'est pas l'empreinte de son texte/u);
  });

  it('les messages ne citent aucun texte', () => {
    const altered = LINES.map((line) => ('define' in line ? { ...line, text: 'Secretum.' } : line));
    let message = '';
    try {
      readAll(altered);
    } catch (error) {
      message = String(error);
    }
    expect(message).not.toBe('');
    expect(message).not.toContain('Secretum');
  });
});

describe('sortes de lignes', () => {
  it('reconnaît une définition et les prières sans analyser la ligne', () => {
    const texts = LINES.map(toCanonicalJson);
    const isKind = (kind: 'define' | 'prayers') => LINES.map((line) => kind in line);
    expect(texts.map(isOrdinaryDefinition)).toEqual(isKind('define'));
    expect(texts.map(isOrdinaryPrayers)).toEqual(isKind('prayers'));
  });

  it('empreinte : 16 premiers chiffres du SHA-256 de l’UTF-8, comme liturgy-oracle.pl', () => {
    // Valeurs rendues par Digest::SHA pour les mêmes textes (vide, puis une lettre accentuée).
    expect(computeShortFingerprint('')).toBe('e3b0c44298fc1c14');
    expect(computeShortFingerprint('é')).toBe('4a99557e4033c353');
  });
});
