/** D'une phrase à des règles d'horaire. Ce qui n'est pas sûr se signale ; rien ne se devine. Pur. */
import {
  countMinutes,
  readClock,
  readDay,
  readRank,
  readTokens,
  spreadHours,
  type Clock,
  type Token,
} from './clock-words.ts';
import { fold } from './fold.ts';
import type { TimeRule } from './types.ts';
import { DAY_OR_PERIOD, RESERVATIONS } from './vocabulary.ts';

const EVERY = 127;
const MONDAY_TO_FRIDAY = 62;
/** Heures plausibles d'une confession : de 5 h à 23 h. */
const PLAUSIBLE = { from: 300, to: 1380 } as const;
const HALF_DAY = 720;

/** « du lundi au vendredi » : tous les jours entre les deux. */
const SPANS_DAYS = /^(au|a|al|to|through|thru|ate|bis|-|hasta|till?|until|do|tot|fins|fins a)$/u;
/** « Jusqu'à 12h » : on ne sait pas quand cela commence. */
const UNTIL =
  /\b(?:until|till|jusqu'a|jusqu'au|ate|hasta|bis|fino a|fino alle|do|tot|fins a)\s(?:as |a |las |les |le |zum |zu )?$/u;
/** « de 16h à 17h ». */
const SPANS_HOURS = /^(a|as|al|alle|to|till?|until|ate|hasta|bis|-|do|tot|fins|fins a|jusqu'a|jusqu'au)$/u;
const isAnd = (token?: Token): boolean =>
  token?.kind === 'link' && /^(et|and|y|e|und|i|es|en|&|,)$/u.test(token.text);
const BETWEEN_DAYS = /^[\s(]*(?:le |les |the |los |el |il |das? |de |dem )?$/u;
const BEFORE_HOUR = /^[\s:]*(?:las |les |le |as )?$/u;

export type TimeReading = { readonly rules: readonly TimeRule[]; readonly doubts: readonly string[] };

type State = {
  days: number;
  /** Rangs dans le mois ; vide : chaque semaine. */
  ranks: readonly number[];
  /** Vrai : aucune heure n'a encore suivi les jours lus. */
  isOpen: boolean;
  lastDay: number;
  isSpanning: boolean;
  readonly rules: TimeRule[];
  /** Heures lues avant tout jour. */
  readonly waiting: (readonly [start: number, end: number])[];
  readonly doubts: Set<string>;
};

function addDays(state: State, days: number): void {
  if (!state.isOpen) Object.assign(state, { days: 0, ranks: [], lastDay: -1 });
  state.isOpen = true;
  state.days |= days;
}

function takeDay(state: State, day: number): void {
  // « Chaque jour, du lundi au vendredi ».
  if (state.isOpen && state.days === EVERY && state.lastDay < 0) state.days = 0;
  if (state.isSpanning && state.isOpen && state.lastDay >= 0) {
    for (let next = state.lastDay; next !== day;) {
      next = (next + 1) % 7;
      state.days |= 1 << next;
    }
  } else addDays(state, 1 << day);
  state.lastDay = day;
  state.isSpanning = false;
}

/** « Premier et troisième samedi » : deux rangs pour le même jour. */
function takeRank(state: State, tokens: readonly Token[], at: number): void {
  const [beforeLink, link, token, next, afterNext] = [-2, -1, 0, 1, 2].map((step) => tokens[at + step]);
  const isFollowed = next?.kind === 'day' || (isAnd(next) && afterNext?.kind === 'rank');
  const isSecond = isAnd(link) && beforeLink?.kind === 'rank';
  // « Premier samedi et troisième dimanche à 16h » : l'heure vaut-elle pour les deux ?
  if (!isFollowed || (state.isOpen && state.days > 0)) state.doubts.add('rang non compris');
  const ranks = isSecond ? state.ranks : [];
  Object.assign(state, {
    days: 0,
    lastDay: -1,
    isOpen: true,
    ranks: [...ranks, readRank(token?.text ?? '')],
  });
}

/** Fin d'une plage, si le mot de liaison et l'heure d'après se suivent. */
function readEnd(text: string, token: Token, link?: Token, last?: Token): Clock | null {
  if (link?.kind !== 'link' || !SPANS_HOURS.test(link.text) || last === undefined) return null;
  if (last.kind !== 'hour' && last.kind !== 'noon') return null;
  const isJoined =
    text.slice(token.end, link.start).trim() === '' && BEFORE_HOUR.test(text.slice(link.end, last.start));
  return isJoined ? readClock(last) : null;
}

/** Début et fin en minutes ; le « pm » de la fin vaut aussi pour le début, s'il reste avant elle. */
function measureRange(start: Clock, end: Clock | null, doubts: Set<string>): readonly [number, number] {
  let from = countMinutes(start);
  let to = end === null ? 0 : countMinutes(end);
  if (end?.half !== undefined && start.half === undefined) {
    from = countMinutes(start, end.half);
    if (from >= to) from = countMinutes(start, end.half === 'p' ? 'a' : 'p');
  }
  const hasHalf = start.half !== undefined || end?.half !== undefined;
  // Personne ne confesse entre une heure et cinq heures du matin : « 3:00 - 4:00 » est l'après-midi. À six heures, on ne sait pas.
  if (!hasHalf && start.hour >= 1 && start.hour <= 5) {
    from += HALF_DAY;
    if (to > 0) to += HALF_DAY;
  } else if (!hasHalf && start.hour === 6) doubts.add('matin ou soir ?');
  if (to > 0 && to <= from) {
    doubts.add('fin avant le début');
    to = 0;
  }
  if (from < PLAUSIBLE.from || from >= PLAUSIBLE.to) doubts.add('heure inhabituelle');
  return [from, to];
}

function addRules({ days, ranks, rules }: State, from: number, to: number): void {
  for (const rank of ranks.length === 0 ? [0] : ranks) {
    const rule = [days, from, to, rank] as const;
    if (!rules.some((known) => String(known) === String(rule))) rules.push(rule);
  }
}

/** Prend une heure, et la fin de sa plage. @returns le nombre de morceaux lus en plus. */
function takeHour(state: State, text: string, tokens: readonly Token[], at: number): number {
  const token = tokens[at] as Token;
  const start = readClock(token);
  if (start === null) return 0;
  const end = readEnd(text, token, tokens[at + 1], tokens[at + 2]);
  if (!start.isSure && end?.isSure !== true) {
    // « samedi 14 » : une date, pas une heure.
    state.doubts.add('nombre isolé');
    return 0;
  }
  if (end === null && UNTIL.test(text.slice(0, token.start))) state.doubts.add('heure de fin seule');
  state.isOpen = false;
  const [from, to] = measureRange(start, end, state.doubts);
  if (state.days === 0) state.waiting.push([from, to]);
  else addRules(state, from, to);
  return end === null ? 0 : 2;
}

function readPart(state: State, text: string, isOnlyDays: boolean): void {
  const tokens = readTokens(text);
  for (let at = 0; at < tokens.length; at++) {
    const token = tokens[at] as Token;
    const [before, next] = [tokens[at - 1], tokens[at + 1]];
    if (token.kind === 'rank') takeRank(state, tokens, at);
    else if (token.kind === 'every') addDays(state, EVERY);
    else if (token.kind === 'working') addDays(state, MONDAY_TO_FRIDAY);
    else if (token.kind === 'day') takeDay(state, readDay(token.text));
    else if (token.kind === 'link') {
      state.isSpanning =
        SPANS_DAYS.test(token.text) &&
        before?.kind === 'day' &&
        next?.kind === 'day' &&
        BETWEEN_DAYS.test(text.slice(before.end, token.start)) &&
        BETWEEN_DAYS.test(text.slice(token.end, next.start));
    } else if (!isOnlyDays) at += takeHour(state, text, tokens, at);
    else if (token.kind === 'hour') state.doubts.add('nombre isolé');
  }
}

/** « De 7h30 à 8h20 le mardi et le jeudi » : les jours viennent après, dans la même phrase, et plus rien ne suit. */
function placeWaiting(state: State, text: string): void {
  if (state.waiting.length === 0) return;
  const tokens = readTokens(text);
  const lastHour = tokens.findLast(({ kind }) => kind === 'hour' || kind === 'noon');
  const firstDay = tokens.find(({ kind }) => ['day', 'every', 'working', 'rank'].includes(kind));
  const isAfter = lastHour !== undefined && firstDay !== undefined && firstDay.start >= lastHour.end;
  if (!isAfter || state.days === 0 || /[;.\n]/u.test(text.slice(lastHour.end, firstDay.start)))
    return void state.doubts.add('jour manquant');
  for (const [from, to] of state.waiting) addRules(state, from, to);
  state.isOpen = false;
}

/** Deux heures seules pour un même jour : deux débuts, ou un début et une fin ? */
const hasLoneHours = (rules: readonly TimeRule[]): boolean =>
  rules.some(([days, , end, rank], at) =>
    rules.some(
      (other, index) => index !== at && !end && !other[2] && (other[0] & days) > 0 && other[3] === rank,
    ),
  );

/**
 * Lit les heures d'une phrase.
 * @param before Mots d'avant le mot « confession » : ils peuvent dire le jour (« Samedi : confessions de 16h à 17h »).
 */
export function readTimes(phrase: string, before = ''): TimeReading {
  const text = spreadHours(fold(phrase));
  const state: State = {
    ...{ days: 0, ranks: [], isOpen: true, lastDay: -1, isSpanning: false },
    ...{ rules: [], waiting: [], doubts: new Set<string>() },
  };
  if (!DAY_OR_PERIOD.test(text.split(/\d/u)[0] ?? '')) readPart(state, fold(before), true);
  state.isOpen = true;
  readPart(state, text, false);
  placeWaiting(state, text);
  if (hasLoneHours(state.rules)) state.doubts.add('début ou fin ?');
  // « Mercredi : 10h ; samedi : » : la page en disait plus.
  if (state.isOpen && state.days > 0 && state.rules.length > 0) state.doubts.add('jour sans heure');
  for (const [pattern, words] of RESERVATIONS) if (pattern.test(text)) state.doubts.add(words);
  return { rules: state.rules, doubts: [...state.doubts] };
}
