// Une leçon de Matines telle que l'heure la dit (docs/office.md, 5.5 et 5.6), sans base : titre, fin, nom du saint, *Te
// Deum*. D'où elle vient : `lesson-source.test.ts` ; ses répons : `lesson-responsory.test.ts`.
import { describe, expect, test } from 'vitest';
import { joinTexts, openFileBook } from '../../../src/office/matins/lesson-book.ts';
import { buildLessonCall, computeMatinsLesson } from '../../../src/office/matins/lessons.ts';
import type { OfficeText } from '../../../src/office/texts/office-texts.ts';
import { buildTestLessons, createTestMatins, showText, type TestMatins } from '../../support/matins.ts';
import { listRules } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const FERIA = 'Tempora/Pent06-2';
const day = { file: FERIA, title: 'Feria III ficta' } as const;
const LESSONS = buildTestLessons(FERIA, 'Feria', [1, 2, 3]);

const readFirst = (text: string, input: TestMatins = {}): string => {
  const headers = officeSections(FERIA, { Lectio1: text });
  return showText(computeMatinsLesson(createTestMatins({ day, rank: 1, headers, ...input }), 1).lesson);
};

describe('texte d’une leçon', () => {
  test('« Tu autem » après la dernière ligne, à la place de ce qui la finit (n. 216)', () => {
    expect(readFirst('Textus fictus.')).toBe('Textus fictus.\n$Tu autem');
    expect(readFirst('Textus fictus.~\n\n')).toBe('Textus fictus.\n$Tu autem');
  });

  test('« Limit Benedictio » : pas de « Tu autem » (triduum, défunts)', () => {
    expect(readFirst('Textus fictus.', { rule: 'Limit Benedictio' })).toBe('Textus fictus.');
  });

  test('« ¶ » et l’appel du *Te Deum* sont ôtés', () => {
    expect(readFirst('Textus ¶ fictus.\n&teDeum\n')).toBe('Textus  fictus.\n$Tu autem');
  });
});

describe('leçons réunies (n. 220a, 221)', () => {
  const lookup = (section: string, text: string): OfficeText | null =>
    openFileBook(createTestMatins({ headers: officeSections(FERIA, { [section]: text }) }), FERIA)(section);

  const EMPTIED = lookup('Lectio5', '(rubrica tridentina)\nVetus.');

  test('une ligne vide entre deux textes, et les sources de chacun ; un texte absent ou vidé n’y est pas', () => {
    const joined = joinTexts([lookup('Lectio2', 'Secunda.'), null, EMPTIED, lookup('Lectio3', 'Tertia.')]);
    expect(joined?.text).toBe('Secunda.\n\nTertia.\n');
    expect(joined?.sources.map(({ section }) => section)).toEqual(['Lectio2', 'Lectio3']);
  });

  test('aucun texte à dire : rien, et non un texte vide', () => {
    expect(EMPTIED?.text).toBe('');
    expect(joinTexts([null, EMPTIED])).toBeNull();
  });
});

describe('ce qui suit la leçon', () => {
  const read = (input: TestMatins = {}) => {
    const context = createTestMatins({ day, rank: 1, headers: LESSONS, ...input });
    const lessons = [1, 2, 3].map((lesson) => computeMatinsLesson(context, lesson));
    return { lessons, rules: listRules(context).filter((id) => id.startsWith('matins.te-deum')) };
  };

  test('un répons après chacune ; ou le *Te Deum* après la dernière seule (n. 226, 239)', () => {
    const without = read();
    expect(without.lessons.map(({ number, hasTeDeum }) => [number, hasTeDeum])).toEqual([
      [1, false],
      [2, false],
      [3, false],
    ]);
    expect(without.lessons.every(({ responsory }) => responsory !== null)).toBe(true);
    expect(without.rules).toEqual(['matins.te-deum-omitted']);

    const { lessons, rules } = read({ rule: 'Feria Te Deum' });
    expect(lessons.map(({ responsory, hasTeDeum }) => [responsory === null, hasTeDeum])).toEqual([
      [false, false],
      [false, false],
      [true, true],
    ]);
    expect(rules).toEqual(['matins.te-deum']);
  });
});

describe('buildLessonCall : les paragraphes dits à la place de l’appel', () => {
  test('la leçon sous son titre, dont les parenthèses se disent, puis le répons', () => {
    const context = createTestMatins({ day, rank: 1, headers: LESSONS });
    expect(buildLessonCall(context, 2)).toMatchObject({
      kind: 'call',
      token: '&lectio(2)',
      blocks: [
        {
          title: 'Lectio 2',
          items: [{ kind: 'script', text: 'Feria lectio 2.\n$Tu autem', parentheses: 'said' }],
        },
        { title: null, items: [{ kind: 'script', text: expect.stringMatching(/^R\. Feria 2/u) as string }] },
      ],
    });
  });

  test('la 2e leçon réunie dit ses deux sources (n. 221a)', () => {
    const context = createTestMatins({ day: { scriptureFile: FERIA }, headers: LESSONS });
    const { blocks } = buildLessonCall(context, 2);
    expect(blocks?.[0]!.items).toMatchObject([
      {
        text: 'Feria lectio 2.\n\nFeria lectio 3.\n$Tu autem',
        sources: [
          { file: FERIA, section: 'Lectio2' },
          { file: FERIA, section: 'Lectio3' },
        ],
      },
    ]);
  });

  test('une suite qui manque : son absence après la leçon, puis « Tu autem », sauf au triduum', () => {
    const headers = buildTestLessons(FERIA, 'Feria', [1, 2]);
    const readItems = (rule: string) =>
      buildLessonCall(createTestMatins({ day: { scriptureFile: FERIA }, headers, rule }), 2).blocks?.[0]!
        .items;
    const missing = { kind: 'absence', file: FERIA, section: 'Lectio3' };
    expect(readItems('')).toMatchObject([
      { text: 'Feria lectio 2.\n', sources: [{ file: FERIA, section: 'Lectio2' }] },
      missing,
      { kind: 'script', text: '$Tu autem', sources: [] },
    ]);
    expect(readItems('Limit Benedictio')).toMatchObject([{ text: 'Feria lectio 2.\n' }, missing]);
  });

  test('après la dernière, le *Te Deum* sous son titre, et pas de répons', () => {
    const context = createTestMatins({ day, rank: 1, rule: 'Feria Te Deum', headers: LESSONS });
    const { blocks } = buildLessonCall(context, 3);
    expect(blocks?.map(({ title }) => title)).toEqual(['Lectio 3', 'Te Deum']);
    expect(blocks?.[1]!.items).toEqual([{ kind: 'script', text: '&teDeum', sources: [] }]);
  });

  test('le nom du saint à la place de « N. », avec sa source, dans la leçon et dans le répons', () => {
    const headers = [
      ...officeSections(TEST_OFFICE_FILE, {
        Name: 'Fictus',
        Lectio1: 'Beátus N. fictus.',
        Responsory1: 'R. O N. ficte.',
      }),
    ];
    const { blocks } = buildLessonCall(createTestMatins({ headers }), 1);
    expect(blocks?.map(({ items }) => items[0])).toMatchObject([
      { text: 'Beátus Fictus fictus.\n$Tu autem', sources: [{ section: 'Lectio1' }, { section: 'Name' }] },
      { text: 'R. O Fictus ficte.\n', sources: [{ section: 'Responsory1' }, { section: 'Name' }] },
    ]);
  });

  test('une leçon absente est une absence sous son titre, jamais « Tu autem » seul', () => {
    const { blocks } = buildLessonCall(createTestMatins({ day, rank: 1 }), 1);
    expect(blocks).toEqual([
      { title: 'Lectio 1', items: [{ kind: 'absence', file: FERIA, section: 'Lectio1' }] },
      { title: null, items: [{ kind: 'absence', file: FERIA, section: 'Responsory1' }] },
    ]);
    // Au dernier livre cherché : le commun, s'il y en a un.
    const commune = { type: 'vide', file: 'Commune/C4' } as const;
    const context = createTestMatins({ day: { ...day, commune }, rank: 1 });
    expect(buildLessonCall(context, 1).blocks?.flatMap(({ items }) => items)).toMatchObject([
      { kind: 'absence', file: 'Commune/C4' },
      { kind: 'absence', file: 'Commune/C4' },
    ]);
  });
});
