/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Psaumes de Prime ; Tierce, Sexte, None et Complies en entier (lot L9 seul ; `docs/office.md`, sections 4.1,
 * 6.3 et 9). Préfixes : `minorhour.`, `compline.`. Le reste de Prime : `rule-catalogue-office-prime.ts`.
 *
 * Vide au lot L1 : une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const MINOR_HOUR_RULES = {} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
