// Page d'une heure, à partir d'une heure factice : titres, repères, omissions, manques, signes affichés.
import { ANTIPHON_RESUMPTION_MARK, type HourPart } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import type { DisplayBlock } from '../../../src/prayer-text/display-blocks.ts';
import type { HourPageBlock } from '../../../src/screens/office/hour-page.ts';
import { LOREM, SETTINGS } from '../mass/mass-fixtures.ts';
import { ABSENCE, buildPage, hourPart, omission, omittedPart, piece, psalm } from './hour-fixtures.ts';

const VERSES = '4:2 Lorem ipsum: * dolor sit.\n4:3a Amet elit: * sed do.\n4:3b Tempor: * magna.';

const hasRuns = (block: HourPageBlock): block is Extract<DisplayBlock, { runs: unknown }> => 'runs' in block;
/** Espaces insécables d'affichage : elles ne comptent pas ici. */
const plain = (text: string) => text.replace(/\s/g, ' ');
/** Ce qui s'écrit dans un bloc, numéro ou signe compris. */
function show(block: HourPageBlock): string {
  if (block.kind === 'partTitle') return `== ${block.title}`;
  if (block.kind === 'omission') return `(${block.text})`;
  if (block.kind === 'heading') return block.text;
  if (block.kind === 'missing') return '(manque)';
  if (!hasRuns(block)) return block.spoken;
  const mark = block.kind === 'psalmVerse' ? block.number : block.kind === 'signed' ? block.sign : null;
  const text = plain(block.runs.map((run) => run.text).join(''));
  return mark === null ? text : `${mark} ${text}`;
}
const showAll = (parts: readonly HourPart[], settings = SETTINGS) =>
  buildPage(parts, settings).blocks.map(show);
const showItems = (...items: Parameters<typeof hourPart>[1]) =>
  showAll([hourPart('psalmody', items)]).slice(1);

describe('parties et repères', () => {
  test('chaque partie dite a son titre, son repère et ses sources, sans doublon', () => {
    const page = buildPage([
      hourPart('hymn', [piece(LOREM), piece(LOREM)], { title: 'Hymnus' }),
      hourPart('oration', [piece(LOREM)]),
    ]);
    expect(page.marks.map(({ id, title }) => [id, title])).toEqual([
      ['hymn', 'Hymne'],
      ['oration', 'Oraison'],
    ]);
    expect(page.parts.map(({ sources }) => sources.map(({ section }) => section))).toEqual([
      ['Text'],
      ['Text'],
    ]);
    expect(page.blocks.find(({ isPartTitle }) => isPartTitle)).toMatchObject({ latinTitle: 'Hymnus' });
  });

  test('la légende suit le premier titre seul, et ne nomme que les signes de la page', () => {
    const readLegends = (...texts: readonly string[]) =>
      buildPage([
        hourPart('opening', [piece(LOREM)]),
        hourPart(
          'oration',
          texts.map((text) => piece(text)),
        ),
      ]).blocks.flatMap((block) => (block.kind === 'partTitle' ? [block.signLegend] : []));
    expect(readLegends('V. Lorem.\nR. Ipsum.')).toEqual(['℣ : verset. ℟ : répons.', null]);
    expect(readLegends('V. Lorem.')).toEqual(['℣ : verset.', null]);
    expect(readLegends('Lorem.')).toEqual([null, null]);
  });

  test('deux débuts : le second, avec le Confiteor, a son nom et son identifiant', () => {
    const page = buildPage([
      hourPart('opening', [piece(LOREM)]),
      hourPart('opening', [piece(LOREM, { token: '$Confiteor' })]),
    ]);
    expect(page.parts.map(({ id, title }) => [id, title])).toEqual([
      ['opening', 'Début'],
      ['opening.2', 'Examen et Confiteor'],
    ]);
  });

  test('une heure écrite en entier dans le propre porte son nom, puis celui de ses parties', () => {
    const page = buildPage([
      hourPart('special', [piece(LOREM)]),
      hourPart('special', [piece(LOREM)], { title: 'Oratio' }),
      hourPart('special', [piece(LOREM)], { title: 'Lorem' }),
    ]);
    expect(page.marks.map(({ title, titleLanguage }) => [title, titleLanguage])).toEqual([
      ['Complies', 'fr'],
      ['Oraison', 'fr'],
      ['Lorem', 'la'],
    ]);
  });

  test('plusieurs psaumes : un sous-repère chacun ; un seul : aucun', () => {
    const second = psalm(VERSES, { psalm: { number: 90, from: null, to: null } });
    const page = buildPage([hourPart('psalmody', [psalm(VERSES), second])]);
    expect(page.marks.map(({ title, parentId }) => [title, parentId])).toEqual([
      ['Psaumes', null],
      ['Psaume 4', 'psalmody'],
      ['Psaume 90', 'psalmody'],
    ]);
    for (const mark of page.marks.slice(1)) {
      expect(page.blocks.find(({ id }) => id === mark.id)).toMatchObject({ kind: 'heading' });
    }
    expect(buildPage([hourPart('psalmody', [psalm(VERSES)])]).marks).toHaveLength(1);
  });

  test('un psaume commence à son antienne ; celle qui ferme le psaume d’avant reste avec lui', () => {
    const second = psalm(VERSES, { psalm: { number: 90, from: null, to: null } });
    const [first, last, next] = ['Ant. Primum.', 'Ant. Ultimum.', 'Ant. Secundum.'].map((text) =>
      piece(text),
    );
    if (first === undefined || last === undefined || next === undefined) throw new Error('Trois antiennes.');
    const { blocks, marks } = buildPage([hourPart('psalmody', [first, psalm(VERSES), last, next, second])]);
    const starts = marks.slice(1).map((mark) => blocks.find(({ id }) => id === mark.id));
    expect(starts.map((block) => block && show(block))).toEqual(['Ant. Primum.', 'Ant. Secundum.']);
  });

  test('une antienne suivie d’un autre texte ne commence pas le psaume qui vient après', () => {
    const { blocks, marks } = buildPage([
      hourPart('psalmody', [psalm(VERSES), piece('Ant. Ultimum.'), piece('V. Lorem ipsum.'), psalm(VERSES)]),
    ]);
    expect(blocks.find(({ id }) => id === marks.at(-1)?.id)).toMatchObject({ kind: 'heading' });
  });
});

describe('psaumes', () => {
  test('un cantique de l’Évangile : son nom français une seule fois, et les deux étiquettes latines de la base', () => {
    const canticle = { title: 'Canticum Lorem', place: 'Lor. 1:2-3' };
    const number = { number: 233, from: null, to: null };
    const simeon = psalm(VERSES, { psalm: number, heading: canticle });
    const own = buildPage([hourPart('gospel-canticle', [simeon], { title: 'Canticum: Lorem' })]);
    expect(own.blocks.filter(({ kind }) => kind === 'partTitle' || kind === 'heading')).toMatchObject([
      { title: 'Cantique de Siméon', latinTitle: 'Canticum: Lorem' },
      { text: 'Canticum Lorem', language: 'la', spoken: 'Canticum Lorem' },
    ]);
    // Parmi des psaumes (Vendredi saint), rien d'autre ne le nomme : le nom français y est, son repère le prend aussi.
    const { blocks, marks } = buildPage([hourPart('special', [psalm(VERSES), simeon])]);
    expect(blocks.filter(({ kind }) => kind === 'heading').at(-1)).toMatchObject({
      ...{ text: 'Cantique de Siméon', latinTitle: 'Canticum Lorem', language: 'fr' },
      spoken: 'Cantique de Siméon, Canticum Lorem',
    });
    expect(marks.slice(1)).toMatchObject([
      { title: 'Psaume 4', titleLanguage: 'fr', isStep: true },
      { title: 'Cantique de Siméon', titleLanguage: 'fr', isStep: true },
    ]);
  });

  test('le titre français dit ses versets en toutes lettres ; un autre cantique garde son titre latin', () => {
    const part = { number: 33, from: { verse: 2, letter: null }, to: { verse: 11, letter: null } };
    const canticle = { title: 'Canticum Lorem', place: 'Lor. 1:2-3' };
    const { blocks } = buildPage([
      hourPart('psalmody', [psalm(VERSES, { psalm: part }), psalm(VERSES, { heading: canticle })]),
    ]);
    expect(blocks.filter(({ kind }) => kind === 'heading')).toMatchObject([
      { language: 'fr', spoken: 'Psaume 33, versets 2 à 11' },
      { language: 'la', spoken: 'Canticum Lorem' },
    ]);
    expect(blocks.map(show)).toContain('Psaume 33 (2–11)');
    expect(blocks.map(show)).toContain('Lor. 1:2-3');
  });

  test('d’où vient un cantique reste une référence, même sans chapitre : elle ne part pas avec les rubriques', () => {
    const creed = psalm(VERSES, { heading: { title: 'Lorem', place: 'Symbolum Ipsum' } });
    const { blocks } = buildPage([hourPart('psalmody', [creed])], { ...SETTINGS, showRubrics: false });
    expect(blocks.filter(({ kind }) => kind === 'reference').map(show)).toEqual(['Symbolum Ipsum']);
  });

  test('la lettre d’un demi-verset ne se montre pas', () => {
    expect(showItems(psalm(VERSES))).toEqual([
      ...['Psaume 4', '2 Lorem ipsum: * dolor sit.', '3 Amet elit: * sed do.', '3 Tempor: * magna.'],
    ]);
  });

  test('« ‡ » d’un verset se montre « † » ; la marque de reprise reste « ‡ »', () => {
    const flex = '4:2 Lorem ‡ ipsum: * dolor.';
    const resumed = `4:3 Lorem ipsum, ${ANTIPHON_RESUMPTION_MARK} dolor: * sit.`;
    const shown = showItems(psalm(`${flex}\n${resumed}`, { resumesAntiphon: true }));
    expect(shown[1]).toBe('2 Lorem † ipsum: * dolor.');
    expect(shown[2]).toBe('3 Lorem ipsum, ‡ dolor: * sit.');
  });
});

describe('ce qui ne se dit pas, et ce qui manque', () => {
  test('une partie omise n’a que sa ligne : ni repère, ni source', () => {
    const page = buildPage([omittedPart('hymn'), hourPart('oration', [piece(LOREM)])]);
    expect(show(page.blocks[0] as HourPageBlock)).toBe('(Pas d’hymne ce jour-là.)');
    expect(page.parts[0]).toMatchObject({ isOmitted: true, omittedWords: 'pas ce jour-là', sources: [] });
    expect(page.marks.map(({ id }) => id)).toEqual(['oration']);
  });

  test('une omission se dit à sa place : en français pour le Gloria Patri, sinon par l’avis de la base', () => {
    const omissions = [
      omission('&Gloria', 'Lorem omittitur'),
      omission('$Lorem', 'Lorem omittitur'),
      omission(null),
    ];
    expect(showItems(psalm('4:2 Lorem ipsum.'), ...omissions, piece('Dolor sit.'))).toEqual([
      ...['Psaume 4', '2 Lorem ipsum.', '(Pas de Gloria Patri ici.)', '(Lorem omittitur)'],
      ...['(Un texte ne se dit pas ici ce jour-là.)', 'Dolor sit.'],
    ]);
  });

  test('un texte que la base n’a pas se dit absent, jamais tu', () => {
    expect(showItems(piece('Lorem ipsum.'), ABSENCE, piece('Dolor sit.'))).toEqual([
      ...['Lorem ipsum.', '(manque)', 'Dolor sit.'],
    ]);
  });

  test('une partie que le moteur n’assemble pas encore se dit manquante sous son titre', () => {
    const part = hourPart('nocturns', [], { blocks: [], isAssembled: false });
    expect(showAll([part])).toEqual(['== Nocturnes', '(manque)']);
  });

  test('une partie dite, mais que le moteur rend vide, se dit manquante sous son titre', () => {
    const empty = [
      hourPart('hymn', [], { blocks: [] }),
      hourPart('hymn', []),
      hourPart('hymn', [piece('_')]),
    ];
    for (const part of empty) {
      expect(showAll([part])).toEqual(['== Hymne', '(manque)']);
      expect(showAll([part], { ...SETTINGS, showRubrics: false })).toEqual(['== Hymne', '(manque)']);
    }
    expect(buildPage(empty.slice(0, 1))).toMatchObject({
      parts: [{ id: 'hymn', isOmitted: false, sources: [] }],
      marks: [{ id: 'hymn' }],
    });
  });

  test('une partie qui n’a que des rubriques se tait, titre compris, quand on les masque', () => {
    const part = hourPart('hymn', [piece('/:Lorem ipsum.:/')]);
    expect(showAll([part])).toEqual(['== Hymne', 'Lorem ipsum.']);
    const hidden = buildPage([part], { ...SETTINGS, showRubrics: false });
    expect(hidden).toEqual({ parts: [], blocks: [], marks: [] });
  });
});

describe('parenthèses', () => {
  const TEXT = 'Lorem (ipsum dolor) sit.';
  const readNatures = (parentheses: 'said' | 'rubric', showRubrics = true) => {
    const settings = { ...SETTINGS, showRubrics };
    const { blocks } = buildPage([hourPart('oration', [piece(TEXT, { parentheses })])], settings);
    const block = blocks[1];
    return block !== undefined && hasRuns(block) ? block.runs : [];
  };

  test('dite, elle garde ses mots dans l’encre du texte, rubriques montrées ou non', () => {
    for (const showRubrics of [true, false]) {
      const runs = readNatures('said', showRubrics);
      expect(runs.map(({ text }) => text).join('')).toBe(TEXT);
      expect(new Set(runs.map(({ tone }) => tone)).size).toBe(1);
    }
  });

  test('rubrique, elle se distingue par son encre, sans ses parenthèses', () => {
    const runs = readNatures('rubric');
    expect(runs.map(({ text }) => text).join('')).toBe('Lorem ipsum dolor sit.');
    expect(new Set(runs.map(({ tone }) => tone)).size).toBe(2);
  });
});
