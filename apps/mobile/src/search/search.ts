/**
 * Recherche dans l'index : requête, classement, résultats prêts à montrer.
 *
 * Ce que la personne cherche ne sort pas d'ici : jamais écrit, jamais noté, passé à SQLite en paramètre. Une
 * erreur de SQLite peut citer la requête : l'appelant ne doit ni la noter ni la montrer.
 */
import type { CalendarData, SqlRow } from '@vigilia/content-reader';
import { TITLE_SECTIONS, type FormularyDates } from './date-of-file.ts';
import { createExcerpt, highlightTitle } from './excerpt.ts';
import { normalizeForMatch } from './fold.ts';
import type { SearchQuery } from './query.ts';
import type { SearchDatabase, SearchOutcome, SearchResult } from './types.ts';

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
};

/** Réponse de l'index, avant lecture de son texte. */
type Candidate = Omit<SearchResult, 'title' | 'excerpt'>;

const isTitleSection = (section: string) => (TITLE_SECTIONS as readonly string[]).includes(section);

function readCandidate(row: SqlRow, dates: FormularyDates): Candidate {
  const domain = row.domain === 'horas' ? 'horas' : 'missa';
  const file = String(row.file);
  const section = String(row.section);
  const occurrence = dates.find({ domain, file, section, variantCondition: String(row.variant_condition) });
  const kind = isTitleSection(section) ? 'title' : 'passage';
  return { id: Number(row.id), kind, domain, file, section, occurrence };
}

/**
 * Vrai pour un texte dit dans l'année, ou une prière de l'ordinaire. Le reste passe après : fêtes empêchées
 * cette année, propres locaux, formulaires d'autres éditions des rubriques.
 */
const isInUse = ({ occurrence, file }: Candidate) => occurrence !== null || file === 'Ordo/Prayers';

type CandidateList = { readonly candidates: readonly Candidate[]; readonly isCut: boolean };

/** Réponses de l'index, sans doublon : les titres, les mots à la suite, puis les mots dans un même texte. */
async function listCandidates(query: SearchQuery, source: SearchSource): Promise<CandidateList> {
  const candidates = new Map<number, Candidate>();
  let isCut = false;
  for (const match of [
    `title : (${query.allWords})`,
    `body : (${query.phrase})`,
    `body : (${query.allWords})`,
  ]) {
    const rows = await source.database.all(SELECT_CANDIDATES, [match]);
    isCut ||= rows.length === MAXIMUM_CANDIDATES;
    for (const candidate of rows.map((row) => readCandidate(row, source.dates))) {
      if (!candidates.has(candidate.id)) candidates.set(candidate.id, candidate);
    }
  }
  // Le tri est stable : l'ordre ci-dessus reste dans chaque moitié.
  const sorted = [...candidates.values()].sort((a, b) => Number(isInUse(b)) - Number(isInUse(a)));
  return { candidates: sorted, isCut };
}

async function readContents(database: SearchDatabase, candidates: readonly Candidate[]) {
  const rows = await database.all(SELECT_CONTENTS, [JSON.stringify(candidates.map(({ id }) => id))]);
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
): SearchResult | null {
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
 * Cherche dans les titres et dans les textes de la messe.
 * @param query Requête (`parseSearchQuery`).
 * @throws Toute erreur de SQLite : l'index est alors à refaire.
 */
export async function searchTexts(query: SearchQuery, source: SearchSource): Promise<SearchOutcome> {
  const { candidates, isCut } = await listCandidates(query, source);
  const isNew = createRepetitionFilter();
  const results: SearchResult[] = [];
  for (let start = 0; start < candidates.length; start += BATCH_SIZE) {
    const batch = candidates.slice(start, start + BATCH_SIZE);
    const contents = await readContents(source.database, batch);
    for (const candidate of batch) {
      const result = createResult(candidate, contents.get(candidate.id) ?? '', query, source.data);
      if (result === null || !isNew(result)) continue;
      if (results.length === MAXIMUM_RESULTS) return { results, hasMore: true };
      results.push(result);
    }
  }
  return { results, hasMore: isCut };
}
