// Recherche dans l'ordinaire : repli, ordre, doublons. Les textes sont neutres, pas liturgiques.
import { describe, expect, test } from 'vitest';
import {
  createOrdinaryIndex,
  indexPrayer,
  searchOrdinary,
  type OrdinaryAnswers,
  type OrdinaryPrayer,
} from '../../src/search/ordinary.ts';
import { parseSearchQuery, type SearchQuery } from '../../src/search/query.ts';

const FIRST_DAY = '2027-01-01';
const SECOND_DAY = '2027-01-03';

/** Prière dont les lignes se suivent à partir du rang `rank`. */
const prayer = (
  lines: readonly string[],
  {
    part = 'canon',
    date = FIRST_DAY,
    rank = 0,
  }: Partial<Pick<OrdinaryPrayer, 'part'>> & {
    date?: string;
    rank?: number;
  } = {},
): OrdinaryPrayer => ({
  part,
  occurrence: { date, massNumber: 1, role: 'ordinary' },
  lines: lines.map((text, index) => ({ text, rank: rank + index })),
});

const search = (typed: string, prayers: readonly OrdinaryPrayer[]): OrdinaryAnswers =>
  searchOrdinary(parseSearchQuery(typed) as SearchQuery, createOrdinaryIndex(prayers.map(indexPrayer)));
const listResults = ({ inOrder, scattered }: OrdinaryAnswers) => [...inOrder, ...scattered];
/** « canon 2, 2027-01-01 », un élément par résultat. */
const listPlaces = (answers: OrdinaryAnswers) =>
  listResults(answers).map(({ part, rank, occurrence }) => `${part} ${rank}, ${occurrence.date}`);
const joinExcerpt = (answers: OrdinaryAnswers) =>
  listResults(answers).map(({ excerpt }) => excerpt.map(({ text }) => text).join(''));

describe('repli', () => {
  test.each(['arbor caeli', 'ÁRBOR CŒLI', 'arbor celi', 'arbor cae'])(
    '« %s » trouve le texte accentué',
    (typed) => {
      const answers = search(typed, [prayer(['Árbor cæli, jucúnda.'])]);
      expect(joinExcerpt(answers)).toEqual(['Árbor cæli, jucúnda.']);
      expect(listResults(answers)[0]?.excerpt.filter(({ isMatch }) => isMatch)).toHaveLength(2);
    },
  );

  test('seul le dernier mot peut être un début de mot', () => {
    const prayers = [prayer(['Arbor alta.'])];
    expect(listPlaces(search('arbor al', prayers))).toHaveLength(1);
    expect(listPlaces(search('arb alta', prayers))).toEqual([]);
    expect(listPlaces(search('rbor', prayers))).toEqual([]);
  });
});

describe('ordre', () => {
  test('la prière qui commence par ces mots, puis les mots à la suite, puis les mots épars', () => {
    const { inOrder, scattered } = search('arbor alta', [
      prayer(['Alta domus, parva arbor.'], { rank: 0 }),
      prayer(['Procul arbor alta.'], { rank: 10 }),
      prayer(['Arbor alta est.'], { rank: 20 }),
    ]);
    expect(inOrder.map(({ rank }) => rank)).toEqual([20, 10]);
    expect(scattered.map(({ rank }) => rank)).toEqual([0]);
  });

  test('à égalité, suit l’ordre donné : la première messe, puis la suivante', () => {
    const places = listPlaces(
      search('arbor', [
        prayer(['Arbor una.'], { part: 'offertory' }),
        prayer(['Arbor duæ.']),
        prayer(['Arbor tres.'], { part: 'gloria', date: SECOND_DAY }),
      ]),
    );
    expect(places).toEqual([`offertory 0, ${FIRST_DAY}`, `canon 0, ${FIRST_DAY}`, `gloria 0, ${SECOND_DAY}`]);
  });
});

describe('lignes', () => {
  const psalm = prayer(['Arbor alta.', 'Domus parva.', 'Arbor sicca.'], { rank: 5 });

  test('le résultat mène à la ligne trouvée', () => {
    expect(listPlaces(search('sicca', [psalm]))).toEqual([`canon 7, ${FIRST_DAY}`]);
  });

  test('les mots d’une phrase coupée en deux lignes se suivent', () => {
    const { inOrder } = search('alta domus', [psalm]);
    expect(inOrder.map(({ rank }) => rank)).toEqual([5]);
  });

  test('des mots de deux prières ne font pas une réponse', () => {
    expect(listPlaces(search('arbor flumen', [psalm, prayer(['Flumen.'], { rank: 20 })]))).toEqual([]);
  });

  test('une suite de mots qui ouvre une ligne l’emporte sur une plus haute', () => {
    const twice = prayer(['Procul arbor alta.', 'Arbor alta est.']);
    expect(listPlaces(search('arbor alta', [twice]))).toEqual([`canon 1, ${FIRST_DAY}`]);
  });
});

describe('doublons', () => {
  test('la même prière à deux messes ne sort qu’une fois, à la première', () => {
    const prayers = [prayer(['Arbor alta.']), prayer(['Arbor, alta'], { date: SECOND_DAY, rank: 3 })];
    expect(createOrdinaryIndex(prayers.map(indexPrayer))).toHaveLength(1);
    expect(listPlaces(search('arbor', prayers))).toEqual([`canon 0, ${FIRST_DAY}`]);
  });

  test('une réponse répétée dans la messe ne sort qu’une fois', () => {
    const prayers = [
      prayer(['Arbor alta.'], { part: 'collect' }),
      prayer(['Arbor alta.', 'Domus.'], { part: 'preface' }),
    ];
    expect(listPlaces(search('arbor', prayers))).toEqual([`collect 0, ${FIRST_DAY}`]);
  });

  test('la prière qu’un propre coupe à une autre messe ne sort pas deux fois', () => {
    const whole = prayer(['Arbor alta.', 'Domus arbor parva.']);
    const cut = prayer(['Domus arbor parva.'], { date: SECOND_DAY, rank: 4 });
    expect(listPlaces(search('arbor', [whole, cut]))).toEqual([`canon 0, ${FIRST_DAY}`]);
  });

  test('une autre fin, à une autre messe, est un autre texte', () => {
    const prayers = [prayer(['Arbor alta: vivat.']), prayer(['Arbor alta: cadat.'], { date: SECOND_DAY })];
    expect(listPlaces(search('arbor', prayers))).toHaveLength(2);
  });

  test('chaque résultat a sa clé, négative : jamais celle d’un texte de l’index', () => {
    const ids = listResults(
      search('arbor', [prayer(['Arbor una.']), prayer(['Arbor altera.'], { rank: 9 })]),
    ).map(({ id }) => id);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(id).toBeLessThan(0);
  });

  test('`says` reconnaît l’extrait d’une prière trouvée, ponctuation et coupures à part', () => {
    const answers = search('arbor', [prayer(['Arbor alta: vivat.', 'Domus.']), prayer(['Flumen latum.'])]);
    const excerpt = (text: string) => [{ text, isMatch: false }];
    expect(answers.says(excerpt('… Arbor alta, vivat domus …'))).toBe(true);
    expect(answers.says(excerpt('Arbor alta cadat'))).toBe(false);
    // Elle ne répond pas à cette requête.
    expect(answers.says(excerpt('Flumen latum'))).toBe(false);
  });
});

test('sans prière, rien', () => {
  expect(listResults(search('arbor', []))).toEqual([]);
  expect(createOrdinaryIndex([indexPrayer(prayer(['✠']))])).toEqual([]);
});
