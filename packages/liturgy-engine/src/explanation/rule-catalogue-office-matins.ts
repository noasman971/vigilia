/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Matines : nocturnes, invitatoire, psaumes, versets, leçons, répons, *Te Deum* (lots L12 et L13 ;
 * `docs/office.md`, section 5). Préfixe : `matins.`.
 *
 * Vide au lot L1 : une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const MATINS_RULES = {} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
