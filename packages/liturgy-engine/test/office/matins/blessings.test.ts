// Absolutions et bénédictions de Matines (docs/office.md, 5.4 ; CR n. 208, 209), sans base.
import { describe, expect, test } from 'vitest';
import { selectNocturnBlessings } from '../../../src/office/matins/blessings.ts';
import type { NocturnNumber } from '../../../src/office/matins/matins-context.ts';
import { createTestMatins, showText, type TestMatins } from '../../support/matins.ts';
import { listRules } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const rankOf = (file: string, text: string) => officeSections(file, { Rank: text });

/** Absolution, puis bénédictions ; et règles notées. */
function read(nocturn: NocturnNumber | null, input: TestMatins) {
  const context = createTestMatins(input);
  const found = selectNocturnBlessings(context, nocturn);
  const texts = found && [showText(found.absolution), ...found.blessings.map(showText)];
  return { texts, rules: listRules(context) };
}

/** Bénédictions d'un saint, d'après la ligne de [Rank] : la deuxième du nocturne unique ou du IIIe. */
const readSaint = (rank: string, input: TestMatins = {}, nocturn: NocturnNumber | null = null) =>
  read(nocturn, { headers: rankOf(input.day?.file ?? TEST_OFFICE_FILE, rank), ...input }).texts?.[2];

const SAINT = 'S. Ficti;;Duplex;;3;;vide C1';
const BASILICA = 'In Dedicatione Basilicæ S. Ficti;;Duplex;;3;;ex C8';

describe('trois nocturnes', () => {
  test('une absolution et une série par nocturne ; au IIIe, l’Évangile puis le saint', () => {
    const input = { headers: rankOf(TEST_OFFICE_FILE, SAINT) };
    expect(read(1, input).texts).toEqual(['Absolutio 1.', 'Prima 1.', 'Prima 2.', 'Prima 3.']);
    expect(read(2, input)).toEqual({
      texts: ['Absolutio 2.', 'Secunda 1.', 'Secunda 2.', 'Secunda 3.'],
      rules: [],
    });
    expect(read(3, input)).toEqual({
      texts: ['Absolutio 3.', 'Evangelica prima.', 'Sanctus.', 'Tertia 3.'],
      rules: ['matins.blessing-of-gospel', 'matins.blessing-of-saint'],
    });
  });

  test('fête sans saint, ou office du temps : « Tertia 2 » reste', () => {
    expect(readSaint('In Dedicatione ficta;;Duplex;;6', {}, 3)).toBe('Tertia 2.');
    expect(readSaint(SAINT, { day: { file: 'Tempora/Pent01-4' } }, 3)).toBe('Tertia 2.');
  });

  test('le titre du saint : « S. », « Ss. », « B. », « Bb. » ou « Sanctorum », en mots entiers', () => {
    expect(readSaint('Ss. Fictorum;;Duplex;;5', {}, 3)).toBe('Sancti.');
    expect(readSaint('B. Ficti;;Duplex;;5', {}, 3)).toBe('Sanctus.');
    expect(readSaint('Omnium Sanctorum;;Duplex;;6', {}, 3)).toBe('Sancti.');
    expect(readSaint('Fictus. Titulus;;Duplex;;6', {}, 3)).toBe('Tertia 2.');
  });

  test('dédicace d’une basilique : « Tertia 2 » reste, et la règle notée ne parle pas d’un saint', () => {
    const headers = rankOf(TEST_OFFICE_FILE, BASILICA);
    expect(read(3, { headers })).toEqual({
      texts: ['Absolutio 3.', 'Evangelica prima.', 'Tertia 2.', 'Tertia 3.'],
      rules: ['matins.blessing-of-gospel', 'matins.blessing-of-basilica'],
    });
    // Celle d'une église de la Vierge a la bénédiction de la Vierge : son commun passe avant le titre.
    const day = { commune: { type: 'ex', file: 'Commune/C11' } };
    expect(read(3, { headers, day }).rules).toEqual([
      'matins.blessing-of-gospel',
      'matins.blessing-of-saint',
    ]);
    expect(readSaint(BASILICA, { day }, 3)).toBe('Virgo.');
  });

  test('fête de la Vierge : son commun, ou une de ses fêtes prise pour commun', () => {
    const rank = 'In Conceptione ficta;;Duplex;;6';
    for (const file of ['Commune/C11', 'Sancti/08-15', 'Sancti/09-08', 'Sancti/12-08']) {
      expect(readSaint(rank, { day: { commune: { type: 'ex', file } } }, 3), file).toBe('Virgo.');
    }
  });

  test('Noël : trois bénédictions propres (n. 209)', () => {
    const file = 'Sancti/12-25';
    expect(read(3, { day: { file }, headers: rankOf(file, 'In Nativitate;;Duplex;;7') })).toEqual({
      texts: ['Absolutio 3.', 'Nativitas 1.', 'Nativitas 2.', 'Nativitas 3.'],
      rules: ['matins.blessings-of-christmas'],
    });
  });
});

describe('un nocturne, premier cas qui convient', () => {
  const FERIA = 'Feria ficta;;Feria;;1';

  test('férie : la série et l’absolution du jour de la semaine', () => {
    const readDay = (dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6) =>
      read(null, {
        day: { file: 'Tempora/Pent06-1', dayOfWeek },
        headers: rankOf('Tempora/Pent06-1', FERIA),
      });
    expect(readDay(4)).toEqual({
      texts: ['Absolutio 1.', 'Prima 1.', 'Prima 2.', 'Prima 3.'],
      rules: ['matins.blessings-of-weekday'],
    });
    expect(readDay(5).texts).toEqual(['Absolutio 2.', 'Secunda 1.', 'Secunda 2.', 'Secunda 3.']);
    expect(readDay(6).texts).toEqual(['Absolutio 3.', 'Tertia 1.', 'Tertia 2.', 'Tertia 3.']);
  });

  test('homélie sur l’Évangile : d’après le titre, ou le fichier', () => {
    const gospel = ['Absolutio 2.', 'Evangelica prima.', 'Tertia 2.', 'Tertia 3.'];
    const readFile = (file: string, rank = FERIA) =>
      read(null, { day: { file }, headers: rankOf(file, rank) }).texts;
    expect(readFile(TEST_OFFICE_FILE, 'In Vigilia S. Ficti;;Simplex;;1.5')).toEqual(gospel);
    expect(readFile('Tempora/093-3', 'Feria IV Quattuor Temporum;;Feria;;4.9')).toEqual(gospel);
    expect(readFile('Tempora/Quadp3-3', 'Feria IV Cinerum;;Feria;;7')).toEqual(gospel);
    for (const file of [
      'Tempora/Quad1-2',
      'Tempora/Quad5-4',
      'Tempora/Quad6-1',
      'Tempora/Pasc5-1',
      'Tempora/Pasc0-1',
      'Tempora/Pasc7-2',
    ]) {
      expect(readFile(file), file).toEqual(gospel);
    }
    // 1960 : trois leçons de l'Écriture ; DO garde la bénédiction, et la règle notée ne parle pas d'homélie.
    const file = 'Tempora/Pasc5-1r';
    expect(read(null, { day: { file }, headers: rankOf(file, FERIA) })).toEqual({
      texts: gospel,
      rules: ['matins.gospel-blessing-on-rogation-monday'],
    });
    for (const file of ['Tempora/Quad6-2', 'Tempora/Pasc5-2', 'Tempora/Adv1-2']) {
      expect(readFile(file)?.[1], file).toBe('Secunda 1.');
    }
  });

  test('dimanche : « Evangelica nona » avant la troisième leçon (n. 166c) ; aussi en Carême', () => {
    const readSunday = (file: string) =>
      read(null, { day: { file, dayOfWeek: 0 }, headers: rankOf(file, 'Dominica ficta;;Semiduplex;;5') });
    const expected = {
      texts: ['Absolutio 1.', 'Tertia 1.', 'Tertia 2.', 'Evangelica nona.'],
      rules: ['matins.blessings-of-sunday'],
    };
    expect(readSunday('Tempora/Pent06-0')).toEqual(expected);
    expect(readSunday('Tempora/Quad2-0')).toEqual(expected);
  });

  test('saint : d’après « S. », ou le commun de la Vierge ; l’absolution reste celle du jour', () => {
    expect(read(null, { headers: rankOf(TEST_OFFICE_FILE, SAINT) })).toEqual({
      texts: ['Absolutio 2.', 'Tertia 1.', 'Sanctus.', 'Tertia 3.'],
      rules: ['matins.blessing-of-saint'],
    });
    // « b. » n'y est pas un mot entier : le sigle « Bb. » en a un aussi.
    expect(readSaint('B. Ficti;;Duplex;;3')).toBe('Sanctus.');
    expect(readSaint('Bb. Fictorum;;Duplex;;3')).toBe('Sancti.');
    const commune = { type: 'ex', file: 'Commune/C11' };
    expect(readSaint('In Festo ficto;;Duplex;;3', { day: { commune } })).toBe('Virgo.');
    // Le test d'un nocturne n'est pas celui de trois : une fête prise pour commun ne suffit pas.
    const day = { commune: { type: 'ex', file: 'Sancti/08-15' } };
    expect(readSaint('In Festo ficto;;Duplex;;3', { day })).toBe('Secunda 2.');
    expect(readSaint(SAINT, { day: { file: 'Tempora/Pent06-2' } })).toBe('Secunda 2.');
  });

  test('dédicace d’une basilique : la série du IIIe, sans bénédiction de saint', () => {
    expect(read(null, { headers: rankOf(TEST_OFFICE_FILE, BASILICA) })).toEqual({
      texts: ['Absolutio 2.', 'Tertia 1.', 'Tertia 2.', 'Tertia 3.'],
      rules: ['matins.blessing-of-basilica'],
    });
  });

  test('samedi de la Vierge : absolution et bénédictions de son commun (n. 209)', () => {
    const day = { file: 'Commune/C10', dayOfWeek: 6 } as const;
    expect(read(null, { day })).toEqual({
      texts: ['Absolutio Virginis.', 'Virgo 1.', 'Virgo 2.', 'Virgo 3.'],
      rules: ['matins.blessings-of-our-lady'],
    });
    const found = read(null, { day: { ...day, file: 'Commune/C10t' } }).texts;
    expect(found?.[0]).toBe('Absolutio Virginis.');
  });

  test('16 juillet, un samedi : le même office sous un autre fichier ; la férie, comme DO, et la règle le dit', () => {
    const file = 'Sancti/07-16sab';
    const day = { file, dayOfWeek: 6, commune: { type: 'ex', file: 'Commune/C10' } } as const;
    const headers = rankOf(file, 'Sanctæ Fictæ Sabbato;;Feria;;1.4;;ex C10');
    expect(read(null, { day, headers })).toEqual({
      texts: ['Absolutio 3.', 'Tertia 1.', 'Tertia 2.', 'Tertia 3.'],
      rules: ['matins.weekday-blessings-on-carmel-saturday'],
    });
  });
});

describe('bénédiction du saint : genre et nombre', () => {
  test.each([
    ['S. Ficti Confessoris', 'Sanctus.'],
    ['Ss. Ficti et Alterius', 'Sancti.'],
    ['S. Fictæ Virginis', 'Sancta.'],
    ['S. Fictæ Viduæ', 'Sancta.'],
    ['S. Fictæ Pœnitentis', 'Sancta.'],
    ['S. Fictæ Poenitentis', 'Sancta.'],
    ['Ss. Fictæ et Alterius Viduarum', 'Sanctæ.'],
    ['Ss. Fictæ et Alterius Virginum', 'Sanctæ.'],
    ['S. Ficti et Sociorum Martyrum', 'Sancti.'],
    ['S. P. N. Benedicti Abbatis', 'Abbas.'],
    ['Dedicatio Basilicæ S. Ficti', 'Tertia 2.'],
  ])('%s : %s', (title, expected) => {
    expect(readSaint(`${title};;Duplex;;3`)).toBe(expected);
  });

  test('le commun d’une vierge ou d’une veuve ; « virgo » dans un titre d’apôtre ou de pontife ne compte pas', () => {
    expect(readSaint('S. Fictæ;;Duplex;;3;;vide C6')).toBe('Sancta.');
    expect(readSaint('S. Fictæ;;Duplex;;3;;ex C7')).toBe('Sancta.');
    expect(readSaint('S. Ficti Confessoris Virginis;;Duplex;;3;;vide C4')).toBe('Sanctus.');
  });

  test('« Quorum Festum » : le pluriel, quel que soit le titre', () => {
    expect(readSaint(SAINT, { rule: 'Quorum Festum' })).toBe('Sancti.');
  });
});

describe('sans bénédictions, ou sans texte', () => {
  test('« Limit Benedictio » : ni absolution ni bénédiction (triduum, défunts)', () => {
    const rule = 'Limit Benedictio Oratio';
    for (const nocturn of [1, 2, 3, null] as const) {
      expect(read(nocturn, { rule })).toEqual({ texts: null, rules: ['matins.without-blessings'] });
    }
  });

  test('source : la ligne de la base ; un texte qui manque est une absence, à sa place', () => {
    const headers = rankOf(TEST_OFFICE_FILE, SAINT);
    expect(selectNocturnBlessings(createTestMatins({ headers }), 3)).toMatchObject({
      absolution: { sources: [{ section: 'Absolutiones', lines: [3, 3] }] },
      blessings: [{}, { sources: [{ section: 'Nocturn 3', lines: [4, 4] }] }, {}],
    });
    const short = officeSections('Psalterium/Benedictions', {
      Absolutiones: 'Absolutio 1.',
      'Nocturn 2': 'Una.',
    });
    expect(read(2, { psalter: short }).texts).toEqual([
      '<Absolutiones>',
      'Una.',
      '<Nocturn 2>',
      '<Nocturn 2>',
    ]);
    // Une ligne vide au milieu d'un tableau n'est pas un texte vide.
    const holed = officeSections('Psalterium/Benedictions', {
      Absolutiones: 'Absolutio 1.\n\nAbsolutio 3.',
      'Nocturn 2': 'Una.\n\nTertia.',
    });
    expect(read(2, { psalter: holed }).texts).toEqual(['<Absolutiones>', 'Una.', '<Nocturn 2>', 'Tertia.']);
    const day = { file: 'Commune/C10', dayOfWeek: 6 } as const;
    expect(read(null, { day, psalter: [] }).texts).toEqual(Array(4).fill('<Benedictio>'));
  });
});
