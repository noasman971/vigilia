// Fichier d'un psaume : titre, versets, coupe (lot L5), sans base. Versets de remplissage.
import { describe, expect, it } from 'vitest';
import {
  cutPsalm,
  readPsalmFile,
  readVerseNumber,
  restrictHeading,
  type PsalmFile,
} from '../../../src/office/psalms/psalm-lines.ts';
import { parsePsalmReference } from '../../../src/office/psalms/psalm-reference.ts';
import { createPrayerContext, psalmFile } from '../../support/office-prayers.ts';

const LINES = [
  '17:1 (Titulus fictus.) Primus * versus.',
  '17:2 Secundus * versus.',
  '17:3a Tertii prior pars * ficta.',
  '17:3b Tertii altera  pars * ficta.',
  '17:4 Quartus † longior, * versus.',
  '17:5a Quinti pars * ficta.',
  '17:5b Quinti reliqua * ficta.',
  '17:6 Sextus * versus.',
];

function readFile(number: number, lines: readonly string[]): PsalmFile {
  const file = readPsalmFile(createPrayerContext({}, [psalmFile(number, lines)]).reader, number);
  if (file === null) throw new Error('fichier absent');
  return file;
}

const cut = (reference: string, lines = LINES) =>
  cutPsalm(readFile(17, lines), parsePsalmReference(reference)!);

describe('numéro d’un verset', () => {
  it.each([
    ['17:3a Tertii', { verse: 3, letter: 'a' }],
    ['17:4 Quartus', { verse: 4, letter: null }],
    ['12 Sine capite', { verse: 12, letter: null }],
    ['$ant', null],
    ['Quicumque ficta', null],
  ])('%s', (line, expected) => {
    expect(readVerseNumber(line)).toEqual(expected);
  });
});

describe('coupe d’un psaume', () => {
  it('sans bornes : toutes les lignes, telles quelles', () => {
    expect(cut('17')).toEqual({ lines: LINES, range: null });
  });

  it('bornes comprises, lignes entières et rang dans le fichier', () => {
    expect(cut('17(2-4)')).toEqual({ lines: LINES.slice(1, 5), range: [2, 5] });
  });

  it('lettre d’une borne : le demi-verset seul', () => {
    expect(cut("17('3b'-'5a')").lines).toEqual(LINES.slice(3, 6));
    expect(cut("17(2-'3a')").lines).toEqual(LINES.slice(1, 3));
  });

  it('borne sans lettre sur un verset coupé : les deux moitiés', () => {
    expect(cut('17(3-5)').lines).toEqual(LINES.slice(2, 7));
    expect(cut('17(3-3)').lines).toEqual(LINES.slice(2, 4));
  });

  it('lettre demandée sur un verset qui n’en a pas : première borne non atteinte, dernière gardée', () => {
    // Comparaison de chaînes de DO : '' ge 'a' est faux, '' le 'a' est vrai (`hs` l. 640-649).
    expect(cut("17('2a'-4)").lines).toEqual(LINES.slice(2, 5));
    expect(cut("17(1-'2a')").lines).toEqual(LINES.slice(0, 2));
  });

  it('deux parts qui se suivent redonnent le psaume : aucun caractère perdu ni doublé', () => {
    const parts = [cut('17(1-2)'), cut("17(3-'5a')"), cut("17('5b'-6)")].flatMap(({ lines }) => lines);
    expect(parts.join('\n')).toBe(LINES.join('\n'));
  });

  it('ligne sans numéro : gardée sans bornes, hors des bornes sinon ; la source ne prétend pas à une suite', () => {
    const lines = [LINES[0]!, '$ant', LINES[1]!];
    expect(cut('17', lines).lines).toEqual(lines);
    expect(cut('17(1-2)', lines)).toEqual({ lines: [LINES[0], LINES[1]], range: null });
  });

  it('versets absents : aucune ligne', () => {
    expect(cut('17(40-50)')).toEqual({ lines: [], range: null });
  });
});

describe('titre d’un cantique', () => {
  const HEADED = ['(Canticum fictum * Lib. 3:1-9)', '3:1 Primus * versus.', '3:2 Secundus * versus.'];

  it('ôté des versets, avec son lieu ; le rang des lignes en tient compte', () => {
    const file = readFile(226, HEADED);
    expect(file.heading).toEqual({ title: 'Canticum fictum', place: 'Lib. 3:1-9' });
    expect(file.lines).toEqual(HEADED.slice(1));
    expect(cutPsalm(file, parsePsalmReference('226(2-9)')!).range).toEqual([3, 3]);
  });

  it('sans parenthèses, et blancs finaux', () => {
    expect(readFile(234, ['Symbolum fictum * Auctor  ', 'Versus * fictus.']).heading).toEqual({
      title: 'Symbolum fictum',
      place: 'Auctor',
    });
  });

  it('jamais pour un psaume, ni pour un cantique sans titre', () => {
    expect(readFile(150, HEADED)).toMatchObject({ heading: null, lines: HEADED, firstLine: 1 });
    expect(readFile(300, HEADED).heading).toBeNull();
    expect(readFile(210, ['3:1 Primus versus.']).heading).toBeNull();
  });

  it('cantique coupé : le lieu dit les versets lus', () => {
    const { heading } = readFile(226, HEADED);
    expect(restrictHeading(heading, parsePsalmReference('226(2-5)')!)?.place).toBe('Lib. 3:2-5');
    expect(restrictHeading(heading, parsePsalmReference('226')!)).toBe(heading);
    expect(restrictHeading(null, parsePsalmReference('226(2-5)')!)).toBeNull();
  });
});
