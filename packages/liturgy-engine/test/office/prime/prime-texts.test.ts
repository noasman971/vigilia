// Capitule, répons bref et leçon brève de Prime (docs/office.md, section 9), sans base.
import { describe, expect, test } from 'vitest';
import {
  PRIME_FILE,
  readPrimeChapter,
  readPrimeLesson,
  readPrimeResponsory,
} from '../../../src/office/prime/prime-texts.ts';
import { createTestPrime, listRules, type TestPrime } from '../../support/prime.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

/** Texte, ou nom de la section absente. */
const readText = (found: { readonly text: string } | { readonly section: string }) =>
  'text' in found ? found.text : `<${found.section}>`;

const own = (section: string, text: string) => officeSections(TEST_OFFICE_FILE, { [section]: text });

/** Verset du répons bref, sans « V. », et la règle notée. */
function readVerse(input: TestPrime): readonly [verse: string | undefined, rules: readonly string[]] {
  const context = createTestPrime(input);
  const lines = readText(readPrimeResponsory(context).responsory).split('\n');
  return [/^V\. (.*)$/u.exec(lines[2]!)?.[1], listRules(context).filter((id) => id.startsWith('prime.'))];
}

const ORDINARY = ['Ordinarius.', ['prime.ordinary-verse']];

describe('capitule', () => {
  test('le même chaque jour, férie comprise ; jamais un propre (n. 241)', () => {
    const expected = '!1 Fict 1:17\nv. Capitulum fictum.\n$Deo gratias';
    const headers = own('Capitulum Prima', '!Fict 9:9\nNumquam.');
    for (const title of ['Feria ficta Simplex', 'Dominica ficta', 'S. Ficti Duplex']) {
      const context = createTestPrime({ day: { title }, headers });
      expect(readText(readPrimeChapter(context)), title).toBe(expected);
      expect(listRules(context), title).toEqual(['prime.fixed-chapter']);
    }
  });
});

describe('verset du répons bref (n. 244)', () => {
  test('« Qui sedes » quand rien ne le change ; le reste du répons et le verset qui le suit', () => {
    const { responsory, versicle } = readPrimeResponsory(createTestPrime());
    expect(readText(responsory)).toBe(
      'R.br. Ficta, * Pars.\nR. Ficta, * Pars.\nV. Ordinarius.\nR. Pars.\n&Gloria1\nR. Ficta, * Pars.',
    );
    expect(readText(versicle)).toBe('V. Unus.\nR. Alter.');
    expect(readVerse({})).toEqual(ORDINARY);
  });

  test.each([
    ['Adv2', '2026-12-08', 'Versus Adv.'],
    ['Nat28', '2026-12-28', 'Versus Nat.'],
    ['Nat5', '2026-01-05', 'Versus Nat.'],
    ['Epi1', '2026-01-12', 'Versus Epi.'],
    ['Pasc2', '2026-04-20', 'Versus Pasch.'],
    ['Pasc6', '2026-05-18', 'Versus Asc.'],
    ['Pasc7', '2026-05-25', 'Versus Pent.'],
  ])('du temps : semaine %s, le %s', (week, date, verse) => {
    const [read, rules] = readVerse({ date, day: { week } });
    expect(read).toMatch(new RegExp(`^${verse}`, 'u'));
    expect(rules).toEqual(['prime.season-verse']);
  });

  test('Carême : le nom du temps n’a pas de verset', () => {
    expect(readVerse({ date: '2026-03-03', day: { week: 'Quad2' } })).toEqual(ORDINARY);
  });

  test('« Doxology= » de l’office passe avant le temps ; celui de la mémoire aussi, comme DO', () => {
    const christmas = { date: '2026-12-28', day: { week: 'Nat28' } } as const;
    expect(readVerse({ rule: 'Doxology=Nat' })).toEqual(['Versus Nat.', ['prime.mystery-verse']]);
    expect(readVerse({ ...christmas, rule: 'Doxology=Epi' })).toEqual([
      'Versus Epi.',
      ['prime.mystery-verse'],
    ]);
    expect(readVerse({ commemorationRule: 'Doxology=Nat' })).toEqual([
      'Versus Nat.',
      ['prime.commemorated-verse'],
    ]);
    expect(readVerse({ rule: 'Doxology=Nat', commemorationRule: 'Doxology=Epi' })[0]).toBe('Versus Nat.');
    expect(readVerse({ commemorationRule: 'Psalmi Dominica' })).toEqual(ORDINARY);
  });

  test('verset propre de l’office : il l’emporte sur tout ; celui du commun ne se lit pas', () => {
    const headers = own('Versum Prima', 'Proprius.\n');
    const day = { week: 'Adv2' };
    for (const input of [{ rule: 'Doxology=Nat' }, { date: '2026-12-10', day }, {}]) {
      expect(readVerse({ ...input, headers })).toEqual(['Proprius.', ['prime.proper-verse']]);
    }
    const commune = { type: 'ex', file: 'Commune/C9' };
    const other = officeSections('Commune/C9', { 'Versum Prima': 'Numquam.' });
    expect(readVerse({ day: { commune }, headers: other })).toEqual(ORDINARY);
  });

  test('du 9 au 15 décembre, sauf le 12 : celui de l’Avent, malgré « Doxology= »', () => {
    const readDecember = (day: number, input: TestPrime = { rule: 'Doxology=Nat' }) =>
      readVerse({ ...input, date: `2026-12-${String(day).padStart(2, '0')}`, day: { week: 'Adv2' } })[0];
    expect([9, 10, 11, 13, 14, 15].map((day) => readDecember(day))).toEqual(Array(6).fill('Versus Adv.'));
    expect([8, 12, 16].map((day) => readDecember(day))).toEqual(Array(3).fill('Versus Nat.'));
    expect(readDecember(10, { commemorationRule: 'Doxology=Nat' })).toBe('Versus Adv.');
    // Les mêmes jours d'un autre mois ne comptent pas.
    expect(readVerse({ date: '2026-07-10', rule: 'Doxology=Nat' })[0]).toBe('Versus Nat.');
  });

  test('« Corp » et « Heart » ne changent rien en 1960 (VAR n. 33)', () => {
    expect(readVerse({ rule: 'Doxology=Corp' })).toEqual(ORDINARY);
    expect(readVerse({ rule: 'Doxology=Heart' })).toEqual(ORDINARY);
    // Même au temps pascal : « Qui sedes », pas le verset du temps.
    expect(readVerse({ rule: 'Doxology=Corp', day: { week: 'Pasc2' } })[1]).toContain('prime.ordinary-verse');
  });

  test('« Nat » cède un dimanche après la Pentecôte, et là seulement', () => {
    const title = 'Dominica XIV Post Pentecosten Semiduplex';
    expect(readVerse({ commemorationRule: 'Doxology=Nat', day: { title } })).toEqual(ORDINARY);
    expect(readVerse({ rule: 'Doxology=Nat', day: { title } })).toEqual(ORDINARY);
    expect(readVerse({ rule: 'Doxology=Epi', day: { title } })[0]).toBe('Versus Epi.');
    for (const other of ['Feria II Post Pentecosten', 'Dominica in Septuagesima']) {
      expect(readVerse({ commemorationRule: 'Doxology=Nat', day: { title: other } })[0]).toBe('Versus Nat.');
    }
  });

  test('sources : celles du répons, puis celle du verset', () => {
    const sections = (input: TestPrime) => {
      const { responsory } = readPrimeResponsory(createTestPrime(input));
      return 'sources' in responsory
        ? responsory.sources.map(({ file, section }) => `${file} [${section}]`)
        : [];
    };
    const ordinary = 'Psalterium/Special/Prima Special [Responsory]';
    expect(sections({})).toEqual([ordinary]);
    expect(sections({ rule: 'Doxology=Nat' })).toEqual([
      ordinary,
      'Psalterium/Special/Prima Special [Responsory Nat]',
    ]);
    expect(sections({ headers: own('Versum Prima', 'Proprius.') })).toEqual([
      ordinary,
      `${TEST_OFFICE_FILE} [Versum Prima]`,
    ]);
  });

  test('temps pascal : « Allelúja » au répons et au verset, après le choix du verset', () => {
    const { responsory, versicle } = readPrimeResponsory(createTestPrime({ day: { week: 'Pasc2' } }));
    expect(readText(responsory)).toContain('V. Versus Pasch.');
    expect(readText(responsory)).toMatch(/^R\.br\. .*allelúja/iu);
    expect(readText(versicle)).toMatch(/^V\. Unus, allelúja\.\nR\. Alter, allelúja\.$/iu);
  });
});

describe('leçon brève (n. 242, 210)', () => {
  test.each([
    ['Pent06', '2026-07-07', 'Per Annum'],
    ['Epi3', '2026-01-27', 'Per Annum'],
    ['Quadp2', '2026-02-10', 'Per Annum'],
    ['Adv2', '2026-12-08', 'Adv'],
    ['Nat28', '2026-12-28', 'Nat'],
    ['Epi1', '2026-01-12', 'Epi'],
    ['Quad2', '2026-03-03', 'Quad'],
    ['Quad5', '2026-03-24', 'Quad5'],
    ['Pasc2', '2026-04-20', 'Pasch'],
    ['Pasc6', '2026-05-18', 'Asc'],
    ['Pasc7', '2026-05-25', 'Pent'],
  ])('du temps, entre sa bénédiction et « Tu autem » : semaine %s, le %s', (week, date, name) => {
    const context = createTestPrime({ date, day: { week } });
    expect(readText(readPrimeLesson(context))).toBe(
      `$benedictio Prima\n!Fict 2:2\nv. Lectio ${name}.\n$Tu autem`,
    );
    expect(listRules(context)).toEqual(['prime.season-lesson']);
  });

  test('jamais celle de l’office', () => {
    const context = createTestPrime({ headers: own('Lectio Prima', 'Numquam.') });
    expect(readText(readPrimeLesson(context))).toContain('Lectio Per Annum.');
  });
});

describe('textes absents de la base', () => {
  test('une absence à la place de chacun ; le verset choisi ne la cache pas', () => {
    const context = createTestPrime({ primeTexts: [], headers: own('Versum Prima', 'Proprius.') });
    const { responsory, versicle } = readPrimeResponsory(context);
    const found = [readPrimeChapter(context), responsory, versicle, readPrimeLesson(context)];
    expect(found.map(readText)).toEqual(['<Dominica>', '<Responsory>', '<Versum>', '<Per Annum>']);
  });

  test('le verset du temps ou du mystère : une absence, jamais « Qui sedes » à sa place', () => {
    const primeTexts = officeSections(PRIME_FILE, { Responsory: 'R.br. Ficta.\nR. Ficta.\nV. Ordinarius.' });
    const read = (input: TestPrime) =>
      readText(readPrimeResponsory(createTestPrime({ ...input, primeTexts })).responsory);
    expect(read({ day: { week: 'Adv2' } })).toBe('<Responsory Adv>');
    expect(read({ rule: 'Doxology=Nat' })).toBe('<Responsory Nat>');
    expect(read({})).toContain('V. Ordinarius.');
  });
});
