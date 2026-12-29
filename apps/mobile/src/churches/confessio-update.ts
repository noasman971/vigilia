/**
 * Horaires de Confessio changés depuis le relevé qui est dans l'app. Demandés au plus une fois par jour, gardés sur le
 * téléphone, posés sur le relevé. Rien n'est envoyé que la date de la dernière mise à jour : ni lieu, ni position.
 */
import { isRecord, readStoredJson, writeStoredJson } from '../preferences/stored-json.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import type { Church, ConfessioDocument } from './church-types.ts';
import { isUuid, readSitesPage, type SiteTimes, type UpdatedChurch } from './confessio-answer.ts';

/** Clé des horaires gardés ; « Effacer mes données » l'ôte avec tout le reste. */
export const UPDATE_KEY = 'churches-update.v1';
const SCHEDULINGS = 'https://confessio.fr/api/schedulings';
/** Une page de cent sites, dix au plus par demande, cinq millions de signes ; ce qui reste vient le lendemain. */
const BOUNDS = { page: 100, pages: 10, letters: 5_000_000, kept: 4_000_000 } as const;

export type ConfessioUpdate = {
  /** Relevé que cette mise à jour complète : avec un autre, elle ne vaut plus. */
  readonly base: string;
  /** Dernier changement reçu : la demande suivante part de lui. */
  readonly since: string;
  /** Jour de la dernière mise à jour entière ; vide : aucune encore. */
  readonly day: string;
  /** Dernier jour où la demande est allée au bout : interrompue, elle reprend le jour même. Vide : jamais. */
  readonly asked: string;
  readonly sites: Readonly<Record<string, readonly UpdatedChurch[]>>;
};

const isTextList = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');
const isDates = (value: unknown): value is readonly number[] =>
  Array.isArray(value) && value.length % 3 === 0 && value.every((item) => Number.isInteger(item));

function readChurch(value: unknown): readonly UpdatedChurch[] {
  if (!Array.isArray(value)) return [];
  const [id, sentences, dates] = value as readonly unknown[];
  return isUuid(id) && isTextList(sentences) && isDates(dates) ? [[id, sentences, dates]] : [];
}

/** Mise à jour gardée pour ce relevé ; `null` : aucune, ou celle d'un relevé d'avant. */
export function readKeptUpdate(
  store: PreferencesStore,
  { depuis }: ConfessioDocument,
): ConfessioUpdate | null {
  const kept = readStoredJson(store, UPDATE_KEY);
  if (!isRecord(kept) || depuis === undefined || kept.base !== depuis || !isRecord(kept.sites)) return null;
  const { base, since, day, asked } = kept;
  if (!isTextList([since, day, asked])) return null;
  const sites = Object.entries(kept.sites).flatMap(([site, churches]) =>
    isUuid(site) && Array.isArray(churches) ? [[site, churches.flatMap(readChurch)] as const] : [],
  );
  return {
    base,
    since: String(since),
    day: String(day),
    asked: String(asked),
    sites: Object.fromEntries(sites),
  };
}

export const keepUpdate = (store: PreferencesStore, update: ConfessioUpdate): boolean =>
  writeStoredJson(store, UPDATE_KEY, update);

export type UpdateRequest = {
  readonly document: ConfessioDocument;
  readonly kept: ConfessioUpdate | null;
  /** Jour du téléphone. */
  readonly today: string;
  /** Texte de la réponse ; `null` : hors ligne, erreur ou arrêt. */
  readonly ask: (address: string) => Promise<string | null>;
};

const writeAddress = (since: string, offset: number): string =>
  `${SCHEDULINGS}?limit=${BOUNDS.page}&offset=${offset}&updated_from=${encodeURIComponent(since)}`;

/** Vrai si Confessio range ses réponses de la plus ancienne à la plus récente : on peut alors reprendre où l'on s'est arrêté. */
const isInOrder = (sites: readonly SiteTimes[]): boolean =>
  sites.every(({ updatedAt }, rank) => updatedAt >= (sites[rank - 1]?.updatedAt ?? ''));

/** Ce qu'une demande a reçu. */
type Received = {
  readonly sites: readonly SiteTimes[];
  /** Vrai : la dernière page est venue. */
  readonly isWhole: boolean;
  /** Vrai : la part du jour est prise. */
  readonly isFull: boolean;
};

/** @returns `null` si rien n'est venu : hors ligne, erreur ou arrêt. */
async function receivePages(
  start: string,
  { document, today, ask }: Pick<UpdateRequest, 'document' | 'today' | 'ask'>,
): Promise<Received | null> {
  const sites: SiteTimes[] = [];
  let [letters, page] = [0, 0];
  while (page < BOUNDS.pages && letters < BOUNDS.letters) {
    const text = await ask(writeAddress(start, page * BOUNDS.page));
    const read = text === null ? null : readSitesPage(text, document.le, today);
    if (text === null || read === null) return page === 0 ? null : { sites, isWhole: false, isFull: false };
    sites.push(...read.sites);
    if (read.received < BOUNDS.page) return { sites, isWhole: true, isFull: false };
    letters += text.length;
    page++;
  }
  return { sites, isWhole: false, isFull: true };
}

/**
 * Demande ce qui a changé, page par page. Finie, ou sa part du jour prise, elle attend le lendemain ; interrompue, elle garde
 * ce qui est venu et reprend à la prochaine ouverture.
 * @returns `null` : rien à garder (pas encore le moment, hors ligne, relevé sans date).
 */
export async function fetchUpdate(request: UpdateRequest): Promise<ConfessioUpdate | null> {
  const { document, kept, today } = request;
  const { depuis: base } = document;
  if (base === undefined || kept?.asked === today) return null;
  const start = kept?.since ?? base;
  const received = await receivePages(start, request);
  if (received === null) return null;
  const { isWhole, isFull } = received;
  const known: ConfessioUpdate = kept ?? { base, since: start, day: '', asked: '', sites: {} };
  const sites = { ...known.sites };
  for (const { site, churches } of received.sites) sites[site] = churches;
  const last = received.sites.reduce(
    (latest, { updatedAt }) => (updatedAt > latest ? updatedAt : latest),
    start,
  );
  const next: ConfessioUpdate = {
    ...{ base, sites },
    asked: isWhole || isFull ? today : known.asked,
    day: isWhole ? today : known.day,
    since: isWhole || isInOrder(received.sites) ? last : start,
  };
  // Trop grosse, elle ralentirait l'app : elle est laissée jusqu'au lendemain, et le relevé suivant la remplacera.
  return JSON.stringify(next).length > BOUNDS.kept ? { ...known, asked: today } : next;
}

export type ChurchTimes = Pick<Church, 'sentences' | 'dates'>;
const NO_TIMES: ChurchTimes = { sentences: [], dates: [] };

/**
 * Horaires d'une église de Confessio, mise à jour posée sur le relevé : un site changé remplace tous ceux qu'il donnait. Une
 * église qui n'en a plus reste, sans heure connue.
 */
export function createTimesReader({ x, s, e }: ConfessioDocument, update: ConfessioUpdate | null) {
  const sites = update?.sites ?? {};
  const changed = new Map<string, ChurchTimes>();
  for (const [id, sentences, dates] of Object.values(sites).flat()) changed.set(id, { sentences, dates });
  const released = new Map(
    e.map(([, , , , , , , id, ranks, dates, site]): [string, ChurchTimes] => {
      const isReplaced = (s?.[site ?? -1] ?? '') in sites;
      const sentences = ranks.map((rank) => x[rank] ?? '').filter((sentence) => sentence !== '');
      return [id, isReplaced ? NO_TIMES : { sentences, dates }];
    }),
  );
  return (id: string): ChurchTimes => changed.get(id) ?? released.get(id) ?? NO_TIMES;
}
