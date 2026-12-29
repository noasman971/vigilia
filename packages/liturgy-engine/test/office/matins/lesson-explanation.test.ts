// Ce que l'explication dit d'une leçon de Matines (docs/office.md, 5.5), sans base : une source et une seule, celle où la
// leçon se lit. `showLessons` contrôle de même chaque leçon des autres tests (`listExplanationProblems`) ; ici, les phrases.
import { describe, expect, test } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { listRecordedSteps } from '../../../src/explanation/explanation-step.ts';
import { getRuleCatalogueEntry } from '../../../src/explanation/rule-catalogue.ts';
import { renderPhrase } from '../../support/matins-explanation.ts';
import { buildTestLessons, createTestMatins, showLessons, type TestMatins } from '../../support/matins.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const NINE = '9 lectiones';
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const SCRIPTURE = 'Tempora/Pent06-2';
const PROPER = buildTestLessons(TEST_OFFICE_FILE, 'Propria', ALL);
const COMMON = buildTestLessons('Commune/C4', 'Communis', ALL);
const WEEKDAY = buildTestLessons(SCRIPTURE, 'Feria', [1, 2, 3]);
const commune = { type: 'vide', file: 'Commune/C4' } as const;

/** Règles de source d'une leçon, et leçon abrégée du saint. */
const SOURCE_RULE = /^matins\.(?:lessons-of|third-lesson-of|abridged-lesson)/u;

/** Phrases qui disent d'où viennent les leçons, dans l'ordre. */
function listLessonPhrases(input: TestMatins, count: 3 | 9 = 3): readonly string[] {
  const context = createTestMatins(input);
  showLessons(context, count);
  return listRecordedSteps(context.texts.reader.decisions.recorder)
    .filter(({ ruleId }) => SOURCE_RULE.test(ruleId))
    .map(renderPhrase);
}

describe('Ier nocturne : la phrase dit le livre lu, et lui seul', () => {
  test('« scriptura1960 » : l’Écriture du jour, et non les leçons propres de l’office', () => {
    const headers = [...PROPER, ...WEEKDAY];
    expect(listLessonPhrases({ day: { scriptureFile: SCRIPTURE }, rule: 'scriptura1960', headers })).toEqual([
      'Leçons du nocturne I : l’Écriture du jour.',
      'Un seul nocturne : la troisième leçon est celle de l’office.',
    ]);
  });

  test('« Lectio1 tempora », à trois nocturnes', () => {
    const input = { day: { scriptureFile: SCRIPTURE }, rank: 6, headers: [...PROPER, ...WEEKDAY] };
    expect(listLessonPhrases({ ...input, rule: `${NINE}\nLectio1 tempora` }, 9)).toEqual([
      'Leçons du nocturne I : l’Écriture du jour.',
      'Leçons du nocturne II : celles de l’office.',
      'Leçons du nocturne III : celles de l’office.',
    ]);
  });

  test('sans leçon ce jour-là, le même mot laisse celles de l’office', () => {
    const phrases = listLessonPhrases({ rank: 6, rule: `${NINE}\nLectio1 tempora`, headers: PROPER }, 9);
    expect(phrases[0]).toBe('Leçons du nocturne I : celles de l’office.');
  });

  test('Noël : ses leçons remplacent celles de l’office', () => {
    const day = { date: parseCivilDate('2026-12-29') };
    const headers = [...PROPER, ...buildTestLessons('Tempora/Nat29', 'Dies 29', [1, 2, 3])];
    const phrases = listLessonPhrases({ day, rank: 6, rule: `${NINE}\nLectio1 TempNat`, headers }, 9);
    expect(phrases[0]).toBe(getRuleCatalogueEntry('matins.lessons-of-christmas').summary);
    expect(phrases.slice(1)).toEqual([
      'Leçons du nocturne II : celles de l’office.',
      'Leçons du nocturne III : celles de l’office.',
    ]);
  });
});

describe('à un seul nocturne, la phrase nomme la 3e leçon, jamais un nocturne II ou III', () => {
  const day = { commune, scriptureFile: SCRIPTURE };

  test('l’homélie d’un dimanche', () => {
    const file = 'Tempora/Pent06-0';
    const sunday = { file, title: 'Dominica ficta Semiduplex', dayOfWeek: 0 } as const;
    const headers = buildTestLessons(file, 'Dominica', ALL);
    expect(listLessonPhrases({ day: sunday, rank: 5, rule: NINE, headers }).slice(0, 2)).toEqual([
      'Leçons du nocturne I : celles de l’office.',
      'Un seul nocturne : la troisième leçon est celle de l’office.',
    ]);
  });

  test('un saint sans leçon à lui : celle du commun', () => {
    expect(listLessonPhrases({ day, headers: [...COMMON, ...WEEKDAY] })).toContain(
      'Un seul nocturne : la troisième leçon est celle du commun (Commune/C4).',
    );
  });

  test('une fête reprise est nommée, jamais dite « commun »', () => {
    const file = 'Sancti/01-06';
    const cited = { commune: { type: 'ex', file } as const, scriptureFile: SCRIPTURE };
    const headers = [...buildTestLessons(file, 'Epiphania', ALL), ...WEEKDAY];
    expect(listLessonPhrases({ day: cited, headers })).toContain(
      'Un seul nocturne : la troisième leçon est celle de Sancti/01-06, que l’office de ce jour reprend.',
    );
    expect(listLessonPhrases({ day: cited, rank: 6, rule: NINE, headers }, 9)).toEqual([
      'Leçons du nocturne I : l’Écriture du jour.',
      'Leçons du nocturne II : celles de Sancti/01-06, que l’office de ce jour reprend.',
      'Leçons du nocturne III : celles de Sancti/01-06, que l’office de ce jour reprend.',
    ]);
  });

  test('un office qui dépend d’un office du temps : ses leçons sont celles de celui-ci', () => {
    const file = 'Tempora/Pasc0-0';
    const cited = { commune: { type: 'ex', file } as const, scriptureFile: SCRIPTURE };
    const headers = [...buildTestLessons(file, 'Paschalis', ALL), ...WEEKDAY];
    expect(listLessonPhrases({ day: cited, rank: 6, rule: NINE, headers }, 9)[0]).toBe(
      'Leçons du nocturne I : celles de Tempora/Pasc0-0, que l’office de ce jour reprend.',
    );
  });

  test('leçon abrégée sans ancienne 4e : elle est de l’office, la phrase ne dit pas « du commun »', () => {
    const abridged = officeSections(TEST_OFFICE_FILE, { Lectio94: 'Contracta.' });
    expect(listLessonPhrases({ day, headers: [...abridged, ...COMMON, ...WEEKDAY] })).toEqual([
      'Leçons du nocturne I : l’Écriture du jour.',
      getRuleCatalogueEntry('matins.abridged-lesson').summary,
    ]);
  });
});

test('une leçon absente n’a pas de source', () => {
  expect(listLessonPhrases({ day: { commune } })).toEqual([]);
});
