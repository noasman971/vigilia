/**
 * Ce que l'écran « Moi » garde : prénom, image, favoris, intentions, jours de prière. Tout reste sur le téléphone.
 * Module pur : forme, valeurs de départ, lecture d'un enregistrement, changements.
 */
import type { GravureName } from '../gravures/gravure-names.ts';
import { isRecord, isStoredId, readStoredList } from '../preferences/stored-json.ts';

/** Clé de l'enregistrement dans la base des préférences. */
export const PERSONAL_KEY = 'personal.v1';

/**
 * Un favori : une prière (`prayer`, sa clé au catalogue), un chapelet, l'angélus et le *Regina cæli* (une seule page),
 * une heure, ou une prière de la bibliothèque (`companion` : `memorare`, `moment/soir`, `chapelet/rosaire`).
 */
export type Favourite = {
  readonly kind: 'prayer' | 'rosary' | 'angelus' | 'hour' | 'companion';
  readonly id: string;
};

export const ANGELUS_FAVOURITE: Favourite = { kind: 'angelus', id: 'angelus' };

export type Intention = { readonly id: string; readonly text: string; readonly isGranted: boolean };

export type Personal = {
  readonly firstName: string;
  readonly portrait: GravureName;
  /** Du plus ancien au plus récent. */
  readonly favourites: readonly Favourite[];
  readonly intentions: readonly Intention[];
  /** Jours où une prière a été ouverte, `2026-12-26`, triés ; les 400 derniers. */
  readonly prayedDays: readonly string[];
};

export const EMPTY_PERSONAL: Personal = {
  firstName: '',
  portrait: 'f-toussaint',
  favourites: [],
  intentions: [],
  prayedDays: [],
};

export const MAX_FIRST_NAME = 24;
export const MAX_INTENTION = 400;
export const MAX_INTENTIONS = 200;
const MAX_FAVOURITES = 100;
const MAX_DAYS = 400;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const KINDS: ReadonlySet<unknown> = new Set(['prayer', 'rosary', 'angelus', 'hour', 'companion']);

const readList = (stored: unknown): readonly unknown[] => (Array.isArray(stored) ? stored : []);

const isSame = (a: Favourite, b: Favourite) => a.kind === b.kind && a.id === b.id;

/** Vrai pour la clé d'un favori. Celle de la bibliothèque peut en joindre deux d'une barre : `moment/soir`. */
function isFavouriteId(kind: unknown, id: unknown): id is string {
  const parts = kind === 'companion' && typeof id === 'string' ? id.split('/') : [id];
  return parts.length <= 2 && parts.every(isStoredId);
}

const readFavourite = (stored: unknown): Favourite[] =>
  isRecord(stored) && KINDS.has(stored.kind) && isFavouriteId(stored.kind, stored.id)
    ? [{ kind: stored.kind as Favourite['kind'], id: stored.id }]
    : [];

/** L'Angélus de la bibliothèque et le *Regina cæli* du catalogue ont eu chacun leur page, donc leur favori. */
const FORMER_ANGELUS: readonly Favourite[] = [
  { kind: 'companion', id: 'angelus' },
  { kind: 'prayer', id: 'regina-caeli' },
];
const joinAngelus = (favourite: Favourite): Favourite =>
  FORMER_ANGELUS.some((former) => isSame(former, favourite)) ? ANGELUS_FAVOURITE : favourite;

/** Favoris gardés, chacun une fois. */
const readFavourites = (stored: unknown): readonly Favourite[] =>
  readList(stored)
    .flatMap(readFavourite)
    .map(joinAngelus)
    .filter((favourite, rank, all) => all.findIndex((kept) => isSame(kept, favourite)) === rank)
    .slice(-MAX_FAVOURITES);

const readIntention = (stored: unknown): Intention | null =>
  isRecord(stored) && isStoredId(stored.id) && typeof stored.text === 'string' && stored.text !== ''
    ? { id: stored.id, text: stored.text.slice(0, MAX_INTENTION), isGranted: stored.isGranted === true }
    : null;

/**
 * Lit un enregistrement de forme inconnue ; ce qui est abîmé reprend sa valeur de départ, sans perdre le reste.
 * @param isPortrait Vrai pour un nom de gravure que l'app a.
 */
export function parsePersonal(stored: unknown, isPortrait: (name: string) => name is GravureName): Personal {
  const source = isRecord(stored) ? stored : {};
  const { firstName, portrait } = source;
  return {
    firstName: typeof firstName === 'string' ? firstName.slice(0, MAX_FIRST_NAME) : '',
    portrait: typeof portrait === 'string' && isPortrait(portrait) ? portrait : EMPTY_PERSONAL.portrait,
    favourites: readFavourites(source.favourites),
    intentions: readStoredList(source.intentions, readIntention, MAX_INTENTIONS).kept,
    prayedDays: readList(source.prayedDays)
      .filter((day): day is string => typeof day === 'string' && DAY_PATTERN.test(day))
      .slice(-MAX_DAYS),
  };
}

export const isFavourite = ({ favourites }: Personal, favourite: Favourite): boolean =>
  favourites.some((kept) => isSame(kept, favourite));

/** Ajoute un favori, ou l'ôte s'il y est déjà. */
export function toggleFavourite(personal: Personal, favourite: Favourite): Personal {
  const others = personal.favourites.filter((kept) => !isSame(kept, favourite));
  const isKept = others.length < personal.favourites.length;
  return { ...personal, favourites: isKept ? others : [...others, favourite].slice(-MAX_FAVOURITES) };
}

/** Note qu'une prière a été ouverte ce jour-là. Rend le même objet si le jour est déjà noté. */
export function markPrayed(personal: Personal, day: string): Personal {
  if (personal.prayedDays.includes(day)) return personal;
  return { ...personal, prayedDays: [...personal.prayedDays, day].sort().slice(-MAX_DAYS) };
}

/** Vrai si la liste est pleine : en ajouter une ferait perdre la plus ancienne. */
export const isIntentionListFull = ({ intentions }: Personal): boolean => intentions.length >= MAX_INTENTIONS;

/** Ajoute une intention en tête de la liste ; un texte vide, ou une liste pleine, ne change rien. */
export function addIntention(personal: Personal, id: string, typed: string): Personal {
  const text = typed.trim().slice(0, MAX_INTENTION);
  if (text === '' || isIntentionListFull(personal)) return personal;
  return { ...personal, intentions: [{ id, text, isGranted: false }, ...personal.intentions] };
}

export const setIntentionGranted = (personal: Personal, id: string, isGranted: boolean): Personal => ({
  ...personal,
  intentions: personal.intentions.map((kept) => (kept.id === id ? { ...kept, isGranted } : kept)),
});

export const removeIntention = (personal: Personal, id: string): Personal => ({
  ...personal,
  intentions: personal.intentions.filter((kept) => kept.id !== id),
});
