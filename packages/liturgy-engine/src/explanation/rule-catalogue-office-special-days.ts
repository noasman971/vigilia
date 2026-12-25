/**
 * Règles de l'office divin (phase 5 ; ADR 0010, section 3.5).
 * Jours à part et Petit Office : triduum, octaves, défunts, Noël, samedi de la Vierge (lots L15 et L16 ;
 * `docs/office.md`, sections 10 et 12). Préfixes : `specialday.`, `littleoffice.`.
 *
 * Presque tout ce qu'un jour à part a de propre suit les règles des autres lots : heure écrite en entier, partie omise ou
 * remplacée, conclusion propre (`hour.`), psaumes et antiennes (`matins.`, `lauds.`, `vespers.`, `minorhour.`). N'entre
 * ici que ce qu'aucune ne dit. Une règle s'ajoute avec le code qui la suit, jamais avant, après son texte et sa référence
 * dans `docs/office.md`.
 */
import type { RuleCatalogueEntry } from './rule-catalogue.ts';

export const SPECIAL_DAY_RULES = {
  // Jeudi et Vendredi saints à Vêpres, Pâques à Matines et à Laudes : les seuls `[Prelude …]` de l'office.
  'specialday.prelude': {
    summary: 'Avant l’heure, une rubrique de l’office de ce jour : qui doit la dire, et qui ne la dit pas.',
    citations: [
      { source: 'CR', number: '173' },
      { source: 'CR', number: '237a' },
    ],
    doSource: [{ file: 'sp', lines: 'l. 124-129' }],
    isDoOnly: false,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;
