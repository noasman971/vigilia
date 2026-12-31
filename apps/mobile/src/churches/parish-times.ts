/**
 * Confessions lues sur le site de chaque paroisse par notre outil (`tools/parish-times`) : des heures sûres, ou la page qui les
 * annonce. La liste est dans la bibliothèque ; les heures se mettent à jour une fois par jour, d'un seul fichier, le même pour tous.
 */
import { isRecord, readStoredJson, writeStoredJson } from '../preferences/stored-json.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import type { Church, HourRule } from './church-types.ts';

/** Clé des heures gardées ; « Effacer mes données » l'ôte avec tout le reste. */
export const PARISH_KEY = 'parish-times.v1';
/** Fichier écrit chaque jour par `.github/workflows/horaires.yml`. */
export const PARISH_ADDRESS =
  'https://github.com/noasman971/vigilia/releases/download/horaires/horaires.json';
const LIMITS = { letters: 3_000_000, churches: 40_000, rules: 40, note: 200, address: 500 } as const;

/** Ce que dit le site d'une paroisse. Sans règle : les heures sont sur sa page. */
export type ParishTimes = readonly [
  /** Page du site ; vide : heures corrigées après un signalement, sans page. */
  url: string,
  /** Dernier jour où le site le disait encore. */
  seen: string,
  rules: readonly HourRule[],
  /** Jour de la correction ; vide : ce que dit le site. */
  corrected?: string,
  note?: string,
];

/** Églises sans confession connue ailleurs, dont le site en parle. */
export type ParishDocument = {
  /** Jour du relevé. */
  readonly le: string;
  /** Fuseaux. */
  readonly z: readonly string[];
  readonly e: readonly (readonly [
    id: string,
    name: string,
    address: string,
    town: string,
    region: string,
    country: string,
    lat: number,
    lon: number,
    zone: number,
    times: ParishTimes,
  ])[];
};

export type ParishUpdate = {
  /** Relevé que cette mise à jour complète : avec un autre, elle ne vaut plus. */
  readonly base: string;
  /** Jour des heures reçues. */
  readonly day: string;
  /** Dernier jour où l'app les a demandées. */
  readonly asked: string;
  readonly times: Readonly<Record<string, ParishTimes>>;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/u;
const isText = (value: unknown, most: number): value is string =>
  typeof value === 'string' && value.length <= most;
const isWithin = (value: unknown, least: number, most: number): boolean =>
  Number.isInteger(value) && (value as number) >= least && (value as number) <= most;

function isRule(value: unknown): value is HourRule {
  if (!Array.isArray(value)) return false;
  const [days, start, end, rank] = value as readonly unknown[];
  return (
    value.length === 4 &&
    isWithin(days, 1, 127) &&
    isWithin(start, 0, 1439) &&
    isWithin(end, 0, 1440) &&
    isWithin(rank, -1, 5)
  );
}

/** Une ligne fausse est laissée, pas le fichier. Seul un vrai site s'ouvre depuis l'app. */
function readTimes(value: unknown): ParishTimes | null {
  if (!Array.isArray(value)) return null;
  const [url, seen, rules, corrected = '', note = ''] = value as readonly unknown[];
  const isPage = isText(url, LIMITS.address) && (url === '' || /^https?:\/\//u.test(url));
  if (!isPage || !isText(seen, 10) || !(seen === '' || DAY.test(seen))) return null;
  if (!Array.isArray(rules) || rules.length > LIMITS.rules || !rules.every(isRule)) return null;
  if (!isText(corrected, 10) || !isText(note, LIMITS.note)) return null;
  return [url, seen, rules, DAY.test(corrected) ? corrected : '', note];
}

function readTimesList(value: unknown): Record<string, ParishTimes> | null {
  if (!isRecord(value)) return null;
  const entries = Object.entries(value).slice(0, LIMITS.churches);
  return Object.fromEntries(
    entries.flatMap(([id, own]) => {
      const times = readTimes(own);
      return times === null ? [] : [[id, times] as const];
    }),
  );
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Fichier publié ; `null` s'il n'a pas la forme attendue. */
export function readPublishedTimes(text: string): Pick<ParishUpdate, 'day' | 'times'> | null {
  const read = text.length > LIMITS.letters ? null : parse(text);
  if (!isRecord(read) || read.version !== 1 || !isText(read.le, 10) || !DAY.test(read.le)) return null;
  const times = readTimesList(read.e);
  return times === null ? null : { day: read.le, times };
}

/** Heures gardées pour ce relevé ; `null` : aucune, ou celles d'un relevé d'avant. */
export function readKeptTimes(store: PreferencesStore, { le }: ParishDocument): ParishUpdate | null {
  const kept = readStoredJson(store, PARISH_KEY);
  if (!isRecord(kept) || kept.base !== le || !isText(kept.day, 10) || !isText(kept.asked, 10)) return null;
  const times = readTimesList(kept.times);
  return times === null ? null : { base: le, day: kept.day, asked: kept.asked, times };
}

export const keepTimes = (store: PreferencesStore, update: ParishUpdate): boolean =>
  writeStoredJson(store, PARISH_KEY, update);

type TimesRequest = {
  readonly document: ParishDocument;
  readonly kept: ParishUpdate | null;
  /** Jour du téléphone. */
  readonly today: string;
  /** Texte de la réponse ; `null` : hors ligne, erreur ou arrêt. */
  readonly ask: (address: string) => Promise<string | null>;
};

/** Demande le fichier du jour ; plus vieux que ce que l'app a déjà, il ne remplace rien. @returns `null` : hors ligne, ou déjà demandé. */
export async function fetchTimes({ document, kept, today, ask }: TimesRequest): Promise<ParishUpdate | null> {
  if (kept?.asked === today) return null;
  const text = await ask(PARISH_ADDRESS);
  const read = text === null ? null : readPublishedTimes(text);
  if (read === null) return null;
  const own = kept ?? {
    day: document.le,
    times: Object.fromEntries(document.e.map((entry) => [entry[0], entry[9]])),
  };
  return {
    base: document.le,
    asked: today,
    ...(read.day < own.day ? { day: own.day, times: own.times } : read),
  };
}

const describeTimes = ([url, seen, rules, corrected = '', note = '']: ParishTimes) => ({
  url,
  verified: corrected === '' ? seen : corrected,
  ...(rules.length === 0 ? {} : { rules: note === '' ? rules : rules.map((rule) => addNote(rule, note)) }),
  ...(corrected === '' ? {} : { isCorrected: true }),
});
const addNote = ([days, start, end, rank]: HourRule, note: string): HourRule => [
  days,
  start,
  end,
  rank,
  0,
  note,
];

/** Églises du relevé, avec les dernières heures reçues. Une paroisse dont le site n'en dit plus rien n'y est plus. */
export function readParishes(
  { z: zones, e: churches }: ParishDocument,
  update: ParishUpdate | null,
): Church[] {
  return churches.flatMap(
    ([page, name, address, town, region, country, lat, lon, zone, own], rank): Church[] => {
      const times = update === null ? own : update.times[page];
      if (times === undefined) return [];
      return [
        {
          ...{ id: `p-${rank}`, source: 'p', page, name, address, town, region, country, lat, lon },
          ...{ timeZone: zones[zone] ?? 'UTC', isTraditional: false, ...describeTimes(times) },
        },
      ];
    },
  );
}

/** Fiche d'Ember, d'après son numéro dans notre outil (« ember:saint-paul »), et l'inverse. */
const EMBER = 'ember:';
export const writeEmberPage = (page: string): string => `mass-times/church/${page.replace(EMBER, '')}/`;
export const readEmberId = (page: string): string => `${EMBER}${page.split('/').findLast(Boolean) ?? ''}`;

/** Une église d'Ember dont un signalement a fait corriger les heures : la correction les remplace. */
export function correctChurch(church: Church, update: ParishUpdate | null): Church {
  const times = update?.times[readEmberId(church.page ?? '')];
  if (times === undefined || (times[3] ?? '') === '') return church;
  const { indication: _indication, url, ...rest } = church;
  const { url: page, ...own } = describeTimes(times);
  return { ...rest, rules: [], ...own, url: page === '' ? url : page };
}
