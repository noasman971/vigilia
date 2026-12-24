/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Texte des psaumes : doxologie, intonation, alléluias ajoutés ou ôtés (lot L5 ; `docs/office.md`,
 * section 4). Préfixe : `psalmody.`.
 *
 * Vide au lot L1 : une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const PSALMODY_RULES = {} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
