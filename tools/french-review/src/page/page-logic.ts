/** Règles de la page, sans navigateur : listes, texte suivant, raccourcis. */
import type { ItemView, ReviewStatus } from '../contract.ts';

export type Filter = 'toReview' | 'reviewed' | 'missing' | 'all';

const FILTER_OF: Readonly<Record<ReviewStatus, Exclude<Filter, 'all'>>> = {
  toReview: 'toReview',
  accepted: 'reviewed',
  corrected: 'reviewed',
  missingFrench: 'missing',
  missingLatin: 'missing',
};

export const listFiltered = (items: readonly ItemView[], filter: Filter): readonly ItemView[] =>
  filter === 'all' ? items : items.filter(({ status }) => FILTER_OF[status] === filter);

export function countByStatus(items: readonly ItemView[]): Record<Filter, number> {
  const counts = { toReview: 0, reviewed: 0, missing: 0, all: items.length };
  for (const { status } of items) counts[FILTER_OF[status]] += 1;
  return counts;
}

/** Prochain texte à relire après celui-ci, puis depuis le début ; `null` s'il n'en reste pas d'autre. */
export function findNextToReview(items: readonly ItemView[], key: string): string | null {
  const place = items.findIndex((item) => item.key === key);
  const following = [...items.slice(place + 1), ...items.slice(0, Math.max(place, 0))];
  return following.find(({ status }) => status === 'toReview')?.key ?? null;
}

/** Texte à ouvrir au démarrage : là où la personne s'était arrêtée, ou le premier qui reste. */
export function findStart(items: readonly ItemView[], place: string | null): string | null {
  const left = items.find(({ key }) => key === place);
  if (left?.status === 'toReview') return left.key;
  return findNextToReview(items, place ?? '') ?? left?.key ?? items[0]?.key ?? null;
}

export type Action = 'accept' | 'correct' | 'next' | 'previous' | 'save' | 'cancel';

export type KeyPress = {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  /** Vrai dans un champ de texte. */
  readonly isTyping: boolean;
};

const SHORTCUTS: Readonly<Record<string, Action>> = {
  a: 'accept',
  c: 'correct',
  arrowright: 'next',
  arrowleft: 'previous',
};

/** Ce que demande une touche ; `null` si elle ne regarde pas l'outil. */
export function readShortcut({ key, ctrlKey, metaKey, altKey, isTyping }: KeyPress): Action | null {
  if (isTyping) {
    if (key === 'Enter' && (ctrlKey || metaKey)) return 'save';
    return key === 'Escape' ? 'cancel' : null;
  }
  return ctrlKey || metaKey || altKey ? null : (SHORTCUTS[key.toLowerCase()] ?? null);
}
