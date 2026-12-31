import { describe, expect, it } from 'vitest';
import { readLineText } from '../../src/books/book-texts.ts';
import { readSpan } from '../../src/books/book-passages.ts';
import {
  cutLongSentence,
  findFirstUnit,
  findReadSentence,
  findReadVerse,
  listBookUnits,
  listRunUnits,
  listTextUnits,
  listVerseUnits,
  markReadRuns,
  toSpokenWords,
} from '../../src/listening/spoken-text.ts';
import { joinRuns } from '../../src/prayer-text/line-breaker.ts';
import { RUN_STYLES, type PrayerRun } from '../../src/prayer-text/runs.ts';

const texts = (units: readonly { readonly text: string }[]) => units.map(({ text }) => text);

describe('un chapitre de livre', () => {
  const lines = [
    { centered: 'De la mer.' },
    '12. Le bateau part. Il va ⟦loin⟧, très loin !',
    { missing: 'Vigilia : cette page manque.' },
    'XII',
    'Le vent se lève.',
  ];
  const units = listBookUnits(lines);

  it('se lit phrase par phrase, sans numéros, sans marques et sans les phrases de Vigilia', () => {
    expect(texts(units)).toEqual([
      'De la mer.',
      'Le bateau part.',
      'Il va loin, très loin !',
      'Le vent se lève.',
    ]);
  });

  it('dit les mots montrés, à leur place', () => {
    for (const { key, text } of units) {
      const span = readSpan(key);
      const shown = readLineText(lines[span?.line ?? -1])?.slice(span?.start, span?.end) ?? '';
      expect(toSpokenWords(shown)).toBe(text);
    }
  });

  it('commence à la ligne en haut de l’écran, ou au début', () => {
    const first = (line: number, part: number) => {
      const key = findFirstUnit(units, { line, part });
      return units.find((unit) => unit.key === key)?.text ?? null;
    };
    expect(first(0, 0)).toBeNull();
    expect(findFirstUnit(units, null)).toBeNull();
    expect(first(1, 0)).toBe('Le bateau part.');
    expect(first(1, 0.6)).toBe('Il va loin, très loin !');
    expect(first(2, 0.5)).toBe('Le vent se lève.');
    expect(first(9, 1)).toBeNull();
  });
});

describe('une prière', () => {
  it('garde ses lignes, et tait ses signes', () => {
    const text = '℣. Priez pour nous, ✠ marins.\n℟. Afin que nous arrivions. Amen.';
    const units = listTextUnits('escale', text);
    expect(texts(units)).toEqual(['Priez pour nous, marins.', 'Afin que nous arrivions.', 'Amen.']);
    const last = findReadSentence(units.at(-1)?.key ?? null, 'escale');
    expect(text.slice(last?.start, last?.end)).toBe('Amen.');
  });

  it('un nom ne se prend pas pour un autre', () => {
    const [unit] = listTextUnits('mer/1', 'Le port.');
    expect(findReadSentence(unit?.key ?? null, 'mer')).toBeNull();
    expect(findReadSentence(unit?.key ?? null, 'mer/1')).toEqual({ start: 0, end: 8 });
    expect(findReadSentence(null, 'mer/1')).toBeNull();
  });
});

describe('des versets', () => {
  const verses = [
    { number: 1, text: 'Au début. Puis la mer.' },
    { number: 2, text: 'texte écrit', spoken: 'texte dit *' },
    { number: 3, text: ' ' },
  ];

  it('un verset est une phrase, sans son numéro', () => {
    expect(listVerseUnits('verset', verses)).toEqual([
      { key: 'verset.1', text: 'Au début. Puis la mer.' },
      { key: 'verset.2', text: 'texte dit' },
    ]);
  });

  it('retrouve le verset lu, dans son chapitre seulement', () => {
    expect(findReadVerse('mer|1.12', 'mer|1')).toBe(12);
    expect(findReadVerse('mer|12.1', 'mer|1')).toBeNull();
    expect(findReadVerse('mer|1.12.40', 'mer|1')).toBeNull();
    expect(findReadVerse(null, 'mer|1')).toBeNull();
  });
});

describe('un paragraphe en morceaux', () => {
  const run = (text: string, more: Partial<PrayerRun> = {}): PrayerRun => ({
    ...RUN_STYLES.text,
    text,
    ...more,
  });
  const runs = [
    run('12', { sizeRatio: 0.7 }),
    run('Il dit : '),
    run('(plus haut) ', { tone: 'rubric' }),
    run('partez. Le 1'),
    run('er', { sizeRatio: 0.7 }),
    run(' partit.'),
  ];
  const units = listRunUnits('p', runs);

  it('tait les rubriques et les numéros en exposant, garde « 1er »', () => {
    expect(texts(units)).toEqual(['Il dit : partez.', 'Le 1er partit.']);
  });

  it('marque la phrase lue sans changer un mot', () => {
    const marked = markReadRuns(runs, findReadSentence(units[1]?.key ?? null, 'p'));
    expect(joinRuns(marked)).toBe(joinRuns(runs));
    expect(joinRuns(marked.filter(({ isRead }) => isRead))).toBe('Le 1er partit.');
    expect(markReadRuns(runs, null)).toBe(runs);
  });
});

describe('une phrase trop longue pour un téléphone', () => {
  it('se coupe après une ponctuation, sinon entre deux mots, sans perdre un mot', () => {
    expect(cutLongSentence('la mer, le vent, le port', 18)).toEqual(['la mer, le vent,', 'le port']);
    expect(cutLongSentence('la mer le vent le port', 16)).toEqual(['la mer le vent', 'le port']);
    expect(cutLongSentence('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  });

  it('ses morceaux gardent sa place', () => {
    const units = listTextUnits('mer', `${'le vent, '.repeat(400)}le port.`);
    expect(units).toHaveLength(2);
    expect(new Set(units.map(({ key }) => key)).size).toBe(1);
    expect(units.every(({ text }) => text.length <= 3000)).toBe(true);
  });
});
