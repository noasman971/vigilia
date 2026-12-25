/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Structure d'une heure : parties omises ou remplacées, heure écrite en entier, prélude, conclusion propre
 * (lot L8 ; `docs/office.md`, sections 6.4 et 11.3). Préfixe : `hour.`.
 *
 * Vide au lot L1 : une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const HOUR_STRUCTURE_RULES = {} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
