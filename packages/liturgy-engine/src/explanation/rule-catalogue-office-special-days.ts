/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Jours à part et Petit Office : triduum, octaves, défunts, Noël, samedi de la Vierge (lots L15 et L16 ;
 * `docs/office.md`, sections 10 et 12). Préfixes : `specialday.`, `littleoffice.`.
 *
 * Vide au lot L1 : une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const SPECIAL_DAY_RULES = {} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
