/**
 * Recherche dans l'index et dans l'ordinaire de la messe : requête, classement, résultats prêts à montrer.
 *
 * Ce que la personne cherche ne sort pas d'ici : jamais écrit, jamais noté, passé à SQLite en paramètre. Une
 * erreur de SQLite peut citer la requête : l'appelant ne doit ni la noter ni la montrer.
 */
import type { CalendarData, SqlRow } from '@vigilia/content-reader';
import { TITLE_SECTIONS, type FormularyDates } from './date-of-file.ts';
import { createExcerpt, highlightTitle } from './excerpt.ts';
import { normalizeForMatch } from './fold.ts';
import { searchOrdinary, type OrdinaryAnswers, type OrdinaryIndex } from './ordinary.ts';
import type { SearchQuery } from './query.ts';
import type { OrdinaryResult, SearchDatabase, SearchOutcome, SearchResult, TextResult } from './types.ts';

/** Au-delà, des mots de plus servent mieux qu'une liste plus longue. */
const MAXIMUM_RESULTS = 40;
/** Réponses classées par requête, de quoi mettre d'abord celles qui ont un jour. Leur texte n'est pas lu. */
const MAXIMUM_CANDIDATES = 400;
/** Textes lus et découpés à la fois : l'écran reprend la main entre deux. */
const BATCH_SIZE = 20;

const SELECT_CANDIDATES = `SELECT text.id, text.domain, text.file, text.section, text.variant_condition
FROM passages JOIN content.texts AS text ON text.id = passages.rowid
WHERE passages MATCH ? ORDER BY passages.rank LIMIT ${MAXIMUM_CANDIDATES}`;

const SELECT_CONTENTS = 'SELECT id, content FROM content.texts WHERE id IN (SELECT value FROM json_each(?))';

/** Ce que lit une recherche. */
export type SearchSource = {
  /** Index ouvert (`openSearchIndex`). */
  readonly database: SearchDatabase;
  readonly data: CalendarData;
  readonly dates: FormularyDates;
  readonly ordinary: OrdinaryIndex;
};

/** Réponse de l'index, avant lecture de son texte. */
type Candidate = Omit<TextResult, 'title' | 'excerpt'>;

/** Réponse, à sa place dans le classement. Une prière de l'ordinaire est déjà prête à montrer. */
type Answer = Candidate | OrdinaryResult;

const isTitleSection = (section: string) => (TITLE_SECTIONS as readonly string[]).includes(section);

function readCandidate(row: SqlRow, dates: FormularyDates): Candidate {
  const domain = row.domain === 'horas' ? 'horas' : 'missa';
  const file = String(row.file);
  const section = String(row.section);
  const occurrence = dates.find({ domain, file, section, variantCondition: String(row.variant_condition) });
  const kind = isTitleSection(section) ? 'title' : 'passage';
  return { id: Number(row.id), kind, domain, file, section, occurrence };
}

/** Fichiers communs à toute messe : prières et préfaces. */
const COMMON_FILES_PREFIX = 'Ordo/';

/**
 * Vrai pour un texte dit dans l'année, ou une prière commune. Le reste passe après : fêtes empêchées cette
 * année, propres locaux, formulaires d'autres éditions des rubriques.
 */
const isInUse = (answer: Answer) =>
  answer.kind === 'ordinary' || answer.occurrence !== null || answer.file === 'Ordo/Prayers';

type AnswerList = { readonly answers: readonly Answer[]; readonly isCut: boolean };

/**
 * Réponses, sans doublon : les titres, les mots à la suite, puis les mots dans un même texte. À chaque rang,
 * l'ordinaire passe avant le propre : il se dit à toute messe, et il est court ; après lui, une prière connue
 * de tous se perdrait parmi les textes qui la citent.
 */
async function listAnswers(
  query: SearchQuery,
  source: SearchSource,
  ordinary: OrdinaryAnswers,
): Promise<AnswerList> {
  const answers = new Map<number, Answer>();
  let isCut = false;
  const add = (found: readonly Answer[]) => {
    for (const answer of found) if (!answers.has(answer.id)) answers.set(answer.id, answer);
  };
  const addTexts = async (match: string) => {
    const rows = await source.database.all(SELECT_CANDIDATES, [match]);
    isCut ||= rows.length === MAXIMUM_CANDIDATES;
    add(rows.map((row) => readCandidate(row, source.dates)));
  };
  await addTexts(`title : (${query.allWords})`);
  add(ordinary.inOrder);
  await addTexts(`body : (${query.phrase})`);
  add(ordinary.scattered);
  await addTexts(`body : (${query.allWords})`);
  // Le tri est stable : l'ordre ci-dessus reste dans chaque moitié.
  const sorted = [...answers.values()].sort((a, b) => Number(isInUse(b)) - Number(isInUse(a)));
  return { answers: sorted, isCut };
}

async function readContents(database: SearchDatabase, answers: readonly Answer[]) {
  const ids = answers.filter(({ kind }) => kind !== 'ordinary').map(({ id }) => id);
  if (ids.length === 0) return new Map<number, string>();
  const rows = await database.all(SELECT_CONTENTS, [JSON.stringify(ids)]);
  return new Map(rows.map((row) => [Number(row.id), String(row.content)]));
}

/** Titre latin d'un fichier : [Officium], sinon le premier champ de [Rank]. */
function readTitle(data: CalendarData, { domain, file }: Candidate): string | null {
  const sections = data.headers.get(`${domain}:${file}`)?.sections;
  const rank = sections?.get('Rank')?.[0]?.text.split(';;')[0];
  const title = (sections?.get('Officium')?.[0]?.text ?? rank ?? '').trim();
  return title === '' ? null : title;
}

/** Résultat à montrer, ou `null` si les mots cherchés ne sont que dans une marque du texte. */
function createResult(
  candidate: Candidate,
  content: string,
  query: SearchQuery,
  data: CalendarData,
): TextResult | null {
  const title = readTitle(data, candidate);
  const excerpt =
    candidate.kind === 'title' ? highlightTitle(title ?? '', query) : createExcerpt(content, query);
  return excerpt === null ? null : { ...candidate, title, excerpt };
}

/**
 * Un texte sans jour, repris mot pour mot d'un autre déjà montré, n'apprend rien : il est écarté. Ainsi
 * [Oratio Pauli], le 22 février, répète une partie de [Oratio].
 */
function createRepetitionFilter(): (result: SearchResult) => boolean {
  const seen = new Set<string>();
  return ({ excerpt, occurrence }) => {
    const key = normalizeForMatch(excerpt.map(({ text }) => text).join(''));
    const isRepeated = seen.has(key);
    seen.add(key);
    return occurrence !== null || !isRepeated;
  };
}

/**
 * Vrai pour une prière commune que l'ordinaire vient de donner (Pater, Confiteor) : la base la garde aussi à
 * part, sans jour, et elle n'ouvrirait rien. Un propre qui la cite, lui, reste.
 */
const isSaidByOrdinary = ({ file, excerpt }: TextResult, ordinary: OrdinaryAnswers) =>
  file.startsWith(COMMON_FILES_PREFIX) && ordinary.says(excerpt);

/**
 * Cherche dans les titres, dans l'ordinaire et dans les autres textes de la messe.
 * @param query Requête (`parseSearchQuery`).
 * @throws Toute erreur de SQLite : l'index est alors à refaire.
 */
export async function searchTexts(query: SearchQuery, source: SearchSource): Promise<SearchOutcome> {
  const ordinary = searchOrdinary(query, source.ordinary);
  const { answers, isCut } = await listAnswers(query, source, ordinary);
  const isNew = createRepetitionFilter();
  /** Résultat à montrer ; `null` : rien à y voir, ou déjà montré. */
  const finish = (answer: Answer, contents: ReadonlyMap<number, string>): SearchResult | null => {
    if (answer.kind === 'ordinary') return answer;
    const result = createResult(answer, contents.get(answer.id) ?? '', query, source.data);
    return result === null || isSaidByOrdinary(result, ordinary) || !isNew(result) ? null : result;
  };
  const results: SearchResult[] = [];
  for (let start = 0; start < answers.length; start += BATCH_SIZE) {
    const batch = answers.slice(start, start + BATCH_SIZE);
    const contents = await readContents(source.database, batch);
    for (const answer of batch) {
      const result = finish(answer, contents);
      if (result === null) continue;
      if (results.length === MAXIMUM_RESULTS) return { results, hasMore: true };
      results.push(result);
    }
  }
  return { results, hasMore: isCut };
}
