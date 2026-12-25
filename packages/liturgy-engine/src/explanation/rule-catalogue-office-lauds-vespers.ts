/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Laudes et Vêpres : psaumes, capitule, hymne, verset, cantique, preces (lot L10 ; `docs/office.md`,
 * sections 4, 6 et 7). Préfixes : `lauds.`, `vespers.`.
 *
 * Vide au lot L1 : une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const LAUDS_AND_VESPERS_RULES = {} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
