// Mémoires d'une heure, d'après horas/specials/orationes.pl de Divinum Officium (`oratio` l. 603-625) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoires de Laudes et de Vêpres, après l'oraison (phase 5, lot L11 ; `docs/office.md`, 8.2) : un paragraphe par mémoire,
 * dans l'ordre de `HourOffice.commemorations`, puis une seule conclusion, celle de la dernière (CR n. 249). Une mémoire à
 * deux oraisons en garde une dans son texte, comme chez DO (`conclusion.ts`) : l'explication le dit par une règle à part.
 *
 * La liste vient de l'office : ce lot ne choisit aucune mémoire et n'en ôte aucune. Elle est vide hors de Laudes et de
 * Vêpres, et au Petit Office.
 */
import { createScriptItem, type HourScriptPart } from '../hour-provider.ts';
import type { HourCommemoration, HourCommemorationOrigin, HourContext } from '../office-types.ts';
import type { CommemorationScript } from './commemoration-script.ts';
import { hasConclusion } from './conclusion.ts';
import { readEmbeddedCommemoration } from './embedded-commemoration.ts';
import { readOfficeCommemoration } from './office-commemoration.ts';
import { noteOrationRule } from './oration-context.ts';
import { readVigilCommemoration } from './vigil-commemoration.ts';

type CommemorationReader = (context: HourContext, commemoration: HourCommemoration) => CommemorationScript;

const READERS: Readonly<Record<HourCommemorationOrigin, CommemorationReader>> = {
  day: readOfficeCommemoration,
  'next-day': readOfficeCommemoration,
  concurrent: readOfficeCommemoration,
  embedded: readEmbeddedCommemoration,
  vigil: readVigilCommemoration,
};

/** Vrai si une mémoire dit encore une conclusion, la première ôtée. */
const keepsConclusion = ({ items }: CommemorationScript): boolean =>
  items.some((item) => item.kind === 'script' && hasConclusion(item.text));

/**
 * Partie des mémoires, ou `null` : aucune ne se dit à cette heure.
 * @param context Contexte de l'heure.
 */
export function buildCommemorations(context: HourContext): HourScriptPart | null {
  const { office, texts } = context;
  if (office.kind !== 'day' || office.commemorations.length === 0) return null;
  const scripts = office.commemorations.map((memory) => READERS[memory.origin](context, memory));
  const blocks = scripts.map(({ items }) => ({ title: null, items }));
  const conclusion = scripts.findLast((script) => script.conclusion !== null)?.conclusion ?? null;
  if (conclusion === null) return { key: 'commemorations', blocks, omission: null };
  const isRepeated = scripts.some(keepsConclusion);
  noteOrationRule(texts, isRepeated ? 'oration.two-conclusions' : 'oration.single-conclusion');
  const last = { title: null, items: [createScriptItem(conclusion, office.file, 'Oratio')] };
  return { key: 'commemorations', blocks: [...blocks, last], omission: null };
}
