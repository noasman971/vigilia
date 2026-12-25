/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Oraison et texte des mémoires, conclusions, litanies (lot L11 ; `docs/office.md`, section 8).
 * Préfixe : `oration.`.
 *
 * Vide au lot L1 : une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const OFFICE_ORATION_RULES = {} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
