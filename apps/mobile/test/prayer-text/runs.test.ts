// Des pièces aux morceaux dessinés : polices, espaces, lettrine. Textes factices.
import { parseMarkup } from '@vigilia/text-markup';
import { describe, expect, test } from 'vitest';
import { joinRuns } from '../../src/prayer-text/line-breaker.ts';
import {
  buildRuns,
  canOpenWithDropCap,
  createLeadingSign,
  RUN_STYLES,
  selectHangingSignStyle,
  styleAfterDropCap,
  styleBoldInitial,
} from '../../src/prayer-text/runs.ts';

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const ACUTE = String.fromCharCode(0x301);

const piecesOf = (line: string) =>
  parseMarkup(line, { domain: 'missa', parentheses: 'rubric' }).flatMap(({ pieces }) => pieces);
const runsOf = (line: string) => buildRuns(piecesOf(line));
const describeRuns = (line: string) => runsOf(line).map(({ text, face, tone }) => [text, face, tone]);

describe('buildRuns', () => {
  test('donne chaque signe à la police qui l’a', () => {
    expect(describeRuns('Lorem + ipsum (dolor sit) amet N. elit.')).toEqual([
      ['Lorem ', 'regular', 'ink'],
      ['✠', 'signs', 'rubric'],
      [' ipsum ', 'regular', 'ink'],
      ['dolor sit', 'italic', 'rubric'],
      [' amet ', 'regular', 'ink'],
      ['N.', 'medium', 'ink'],
      [' elit.', 'regular', 'ink'],
    ]);
  });

  test('un numéro de verset au milieu d’une ligne ne touche pas le mot qu’il annonce', () => {
    const verse = parseMarkup('4:2 Lorem: * (4a) ipsum.', { domain: 'horas', parentheses: 'said' });
    const runs = buildRuns(verse.flatMap(({ pieces }) => pieces.slice(1)));
    expect(joinRuns(runs)).toBe(`Lorem:${NO_BREAK_SPACE}* 4a${NO_BREAK_SPACE}ipsum.`);
  });

  test('écrit les noms saisis, à l’ablatif donné', () => {
    const runs = buildRuns(piecesOf('Lorem N.p et N.b.'), { pope: 'Ipso', bishop: '' });
    expect(joinRuns(runs)).toBe('Lorem Ipso et N..');
  });

  test('tient l’astérisque avec le mot qui la précède', () => {
    expect(describeRuns('Lorem ipsum, * dolor.')).toEqual([
      [`Lorem ipsum,${NO_BREAK_SPACE}`, 'regular', 'ink'],
      ['*', 'semiBold', 'rubric'],
      [' dolor.', 'regular', 'ink'],
    ]);
  });

  test('une rubrique ôtée ne laisse ni double espace ni espace de bord', () => {
    const shown = (line: string) => buildRuns(piecesOf(line).filter(({ kind }) => kind !== 'rubric'));
    expect(joinRuns(shown('Lorem (dolor) ipsum.'))).toBe('Lorem ipsum.');
    expect(joinRuns(shown('(dolor) Lorem ipsum. (sit)'))).toBe('Lorem ipsum.');
    expect(shown('Lorem (dolor)')).toHaveLength(1);
    expect(shown('(dolor sit)')).toEqual([]);
  });

  test('une rubrique ne touche pas le mot voisin, même si la base n’a pas d’espace', () => {
    expect(joinRuns(runsOf('Lorem ipsum:(Dolor sit.)'))).toBe('Lorem ipsum: Dolor sit.');
    expect(joinRuns(runsOf('Lorem (dolor.)Ipsum'))).toBe('Lorem dolor. Ipsum');
    expect(joinRuns(runsOf('Lorem (dolor), ipsum.'))).toBe('Lorem dolor, ipsum.');
  });

  test('une rubrique ôtée entre deux virgules n’en laisse qu’une', () => {
    const shown = (line: string) => buildRuns(piecesOf(line).filter(({ kind }) => kind !== 'rubric'));
    expect(joinRuns(shown('Lorem, (dolor), ipsum.'))).toBe('Lorem, ipsum.');
  });

  test('garde la croix et l’italique dans un paragraphe d’un autre style', () => {
    const runs = buildRuns(piecesOf('LOREM IPSUM + DOLOR.'), {}, RUN_STYLES.consecration);
    expect(runs.map(({ face }) => face)).toEqual(['medium', 'signs', 'medium']);
  });
});

describe('signes', () => {
  test('℣ et ℟ en romain, les lettres en italique', () => {
    expect(selectHangingSignStyle('℣')).toBe(RUN_STYLES.hangingSign);
    expect(selectHangingSignStyle('S.')).toBe(RUN_STYLES.roleSign);
    expect(selectHangingSignStyle('Ant.')).toBe(RUN_STYLES.antiphonSign);
    expect(createLeadingSign('℟')).toMatchObject({
      text: `℟${NO_BREAK_SPACE}${NO_BREAK_SPACE}`,
      face: 'regular',
    });
    expect(createLeadingSign('M.')).toMatchObject({
      text: `M.${NO_BREAK_SPACE}${NO_BREAK_SPACE}`,
      face: 'italic',
    });
  });
});

describe('lettrine', () => {
  test('demande une capitale mesurée au début d’un texte', () => {
    expect(canOpenWithDropCap(runsOf('Lorem ipsum.'))).toBe(true);
    expect(canOpenWithDropCap(runsOf('Ánimi dolor.'))).toBe(true);
    expect(canOpenWithDropCap(runsOf('lorem ipsum.'))).toBe(false);
    expect(canOpenWithDropCap(runsOf('+ Lorem ipsum.'))).toBe(false);
    expect(canOpenWithDropCap(runsOf(`Œ${ACUTE}lorem ipsum.`))).toBe(false);
    expect(canOpenWithDropCap([])).toBe(false);
  });

  test('met la fin du premier mot en petites capitales, sans changer ses lettres', () => {
    const [word, rest] = styleAfterDropCap(runsOf('Lorem ipsum.'));
    expect(word).toEqual({ ...RUN_STYLES.smallCaps, text: 'orem' });
    expect(rest?.text).toBe(' ipsum.');
  });

  test('laisse en minuscules un mot dont une lettre n’a pas de petite capitale', () => {
    for (const word of ['Quǽlorem', `Cœ${ACUTE}lorem`]) {
      const [first] = styleAfterDropCap(runsOf(`${word} ipsum.`));
      expect(first).toMatchObject({ face: 'regular', text: `${word.slice(1)} ipsum.` });
    }
  });

  test('un premier mot d’une lettre ne laisse pas d’espace en tête', () => {
    expect(joinRuns(styleAfterDropCap(runsOf('O lorem ipsum.')))).toBe('lorem ipsum.');
    expect(styleAfterDropCap(runsOf('O'))).toEqual([]);
  });

  test('en très grand texte, seule la première lettre passe en gras', () => {
    const runs = styleBoldInitial(runsOf('O lorem.'), 'dropCap');
    expect(runs.map(({ text, face, tone }) => [text, face, tone])).toEqual([
      ['O', 'semiBold', 'dropCap'],
      [' lorem.', 'regular', 'ink'],
    ]);
  });
});
