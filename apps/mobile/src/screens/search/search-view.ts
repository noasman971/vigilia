/** Phrases de la recherche et forme d'un résultat. Pur : rien n'est inventé si un titre ou un jour manque. */
import { parseCivilDate, type LiturgicalColor } from '@vigilia/liturgy-engine';
import type { AppEngine } from '../../liturgy/engine.ts';
import type {
  ExcerptPiece,
  MassOccurrence,
  SearchOutcome,
  SearchResult,
  SearchState,
  TextResult,
} from '../../search/types.ts';
import { formatLongDate } from '../../ui/liturgical-words.ts';
import { nameMassPart } from '../mass/part-names.ts';
import { isSaidAsCommemoration, nameSection, PREFACE_FILE, type SectionName } from './section-names.ts';

/** Message sous le champ : une phrase, une aide, et ce qu'on peut faire. */
export type SearchMessage = {
  readonly title: string;
  readonly body: string | null;
  readonly canRetry: boolean;
};

const SCOPE = 'La recherche porte sur les textes de la messe, en latin.';

/** « 1 résultat », « 12 résultats », « Les 40 premiers résultats ». */
function countResults({ results, hasMore }: SearchOutcome): string {
  if (hasMore) return `Les ${results.length} premiers résultats`;
  return results.length === 1 ? '1 résultat' : `${results.length} résultats`;
}

function describeReadySearch(outcome: SearchOutcome | null, isSearching: boolean, typed: string) {
  if (outcome === null) {
    const isTooShort = typed.trim() !== '' && !isSearching;
    return isTooShort
      ? { title: 'Écrivez quelques lettres de plus.', body: null }
      : { title: 'Un mot, un titre de fête ou une référence. Les accents ne comptent pas.', body: SCOPE };
  }
  if (outcome.results.length === 0) {
    return { title: 'Aucun résultat.', body: `Essayez un mot plus court, ou un seul mot. ${SCOPE}` };
  }
  return {
    title: countResults(outcome),
    body: outcome.hasMore ? 'Ajoutez un mot pour préciser.' : null,
  };
}

/**
 * Message sous le champ.
 * @param typed Ce que la personne a écrit.
 */
export function describeSearch(state: SearchState, typed: string): SearchMessage {
  if (state.status === 'preparing') {
    return {
      title: 'La recherche se prépare.',
      body: 'Vous pouvez déjà écrire : les résultats viendront seuls.',
      canRetry: false,
    };
  }
  if (state.status === 'unavailable') {
    return {
      title: 'La recherche n’a pas pu se préparer.',
      body: 'Tout le reste de l’app marche.',
      canRetry: true,
    };
  }
  return { ...describeReadySearch(state.outcome, state.isSearching, typed), canRetry: false };
}

/** Mois abrégés, comme les jours du calendrier (« mer. »). */
const SHORT_MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
] as const;

/** Jour d'un résultat, dans la marge : « 5 », « janv. », et l'année si ce n'est pas celle d'aujourd'hui. */
export type ResultDay = {
  readonly dayNumber: string;
  readonly month: string;
  readonly year: string | null;
};

export function describeResultDay(date: string, today: string): ResultDay {
  const { year, month, day } = parseCivilDate(date);
  const isThisYear = year === parseCivilDate(today).year;
  return {
    dayNumber: String(day),
    month: SHORT_MONTHS[month - 1] ?? '',
    year: isThisYear ? null : String(year),
  };
}

/** Ce que montre un résultat. */
export type ResultView = {
  /** Titre latin, en morceaux : les mots trouvés s'y distinguent. Vide : la partie tient lieu de titre. */
  readonly title: readonly ExcerptPiece[];
  /** Partie de la messe ; `null` si c'est le titre lui-même qui répond, ou si elle n'a pas de nom. */
  readonly part: SectionName | null;
  /** Pourquoi ce texte se dit à cette messe, s'il n'en est pas le propre : « mémoire », « commun », « ordinaire ». */
  readonly roleWord: string | null;
  /** Extrait du texte ; `null` si c'est le titre qui répond. */
  readonly excerpt: readonly ExcerptPiece[] | null;
  /** Phrase d'un texte qui n'ouvre aucune messe ; `null` s'il en ouvre une. */
  readonly closedReason: string | null;
};

function nameRole(result: TextResult): string | null {
  if (isSaidAsCommemoration(result)) return 'mémoire';
  return result.occurrence?.role === 'commune' ? 'commun' : null;
}

/** Une prière commune que les messes cherchées ne disent pas (« Te Deum ») n'a pas de jour à elle. */
function describeMissingDay({ occurrence, file }: TextResult): string | null {
  if (occurrence !== null) return null;
  const isCommon = file.startsWith('Ordo/') && file !== PREFACE_FILE;
  return isCommon ? 'Texte sans jour propre.' : 'Aucune messe dans l’année qui vient.';
}

export function describeResult(result: SearchResult): ResultView {
  if (result.kind === 'ordinary') {
    const part = { text: nameMassPart({ key: result.part, title: null }).title, language: 'fr' } as const;
    return { title: [], part, roleWord: 'ordinaire', excerpt: result.excerpt, closedReason: null };
  }
  const isTitle = result.kind === 'title';
  const plainTitle = result.title === null ? [] : [{ text: result.title, isMatch: false }];
  return {
    title: isTitle ? result.excerpt : plainTitle,
    part: isTitle ? null : nameSection(result),
    roleWord: nameRole(result),
    excerpt: isTitle ? null : result.excerpt,
    closedReason: describeMissingDay(result),
  };
}

const joinPieces = (pieces: readonly ExcerptPiece[]) => pieces.map(({ text }) => text).join('');

/**
 * Nom d'un résultat pour le lecteur d'écran : titre, partie, jour en toutes lettres, extrait.
 * @param details Ligne discrète telle qu'à l'écran : partie, couleur, « mémoire ».
 */
export function describeSpokenResult(result: SearchResult, details: readonly string[]): string {
  const { title, excerpt, closedReason } = describeResult(result);
  const day = result.occurrence === null ? closedReason : formatLongDate(result.occurrence.date);
  const sentences = [joinPieces(title), details.join(', '), day ?? '', joinPieces(excerpt ?? [])];
  return sentences
    .map((sentence) => sentence.trim().replace(/\.$/, ''))
    .filter((sentence) => sentence !== '')
    .join('. ');
}

/** Paramètres de l'adresse de la messe (`mass-request.ts`). */
export type MassLink = {
  readonly date: string;
  readonly messe: string;
  readonly partie?: string;
  readonly ligne?: string;
};

/** Adresse qu'un résultat ouvre : la messe, et l'endroit où se dit une prière de l'ordinaire. */
export function describeMassLink(result: SearchResult): MassLink | null {
  if (result.occurrence === null) return null;
  const { date, massNumber } = result.occurrence;
  const mass = { date, messe: String(massNumber) };
  return result.kind === 'ordinary' ? { ...mass, partie: result.part, ligne: String(result.rank) } : mass;
}

/** Couleur de la messe qu'un résultat ouvre ; `null` si elle ne se calcule pas. */
export function findOccurrenceColor(
  engine: Pick<AppEngine, 'plan'>,
  occurrence: MassOccurrence | null,
): LiturgicalColor | null {
  if (occurrence === null) return null;
  try {
    const { masses } = engine.plan(occurrence.date);
    return masses.find(({ massNumber }) => massNumber === occurrence.massNumber)?.color?.color ?? null;
  } catch {
    // Le résultat reste utile sans sa pastille.
    return null;
  }
}
