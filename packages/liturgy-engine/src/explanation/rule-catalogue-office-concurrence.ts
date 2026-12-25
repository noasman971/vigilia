/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Concurrence : choix de l'office de Vêpres et de Complies, mémoire de l'autre office (lots L6 et L7 ;
 * `docs/office.md`, sections 2 et 3). Préfixe : `concurrence.`.
 *
 * Vide au lot L1 : une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const CONCURRENCE_RULES = {} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
