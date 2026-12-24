/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Prime, hors ses psaumes : capitule, verset du répons bref, leçon brève, martyrologe (lot L14 ;
 * `docs/office.md`, section 9). Préfixe : `prime.`. Ses psaumes sont au lot L9, avec ceux des autres petites
 * heures (`rule-catalogue-office-minor-hours.ts`).
 *
 * Vide au lot L1 : une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const PRIME_RULES = {} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
