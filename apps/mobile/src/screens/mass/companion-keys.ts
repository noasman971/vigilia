/** Clé d'un bloc du missel : ses seules lettres, sans accents, rubriques ni noms. Elle relie le latin à ce qui l'accompagne. Pur. */
import type { PrayerRun } from '../../prayer-text/runs.ts';
import type { MassPageBlock } from './mass-page.ts';

/** Lettres seules, sans accents ; « j » et « i » ne font qu'un. */
export const normalize = (text: string): string =>
  text
    .toLowerCase()
    .replace(/æ/gu, 'ae')
    .replace(/œ/gu, 'oe')
    .normalize('NFD')
    .replace(/[^a-z]/gu, '')
    .replace(/j/gu, 'i');

/** Texte dit : une rubrique dans la ligne se masque, un nom se règle, et la clé n'en change pas. */
const readSaid = (runs: readonly PrayerRun[]): string =>
  runs
    .filter(({ tone }) => tone !== 'rubric')
    .map(({ text, face, sizeRatio }) => (face === 'medium' && sizeRatio === undefined ? '' : text))
    .join('');

export function readBlockText(block: MassPageBlock): string {
  if (block.kind === 'rubric') return block.runs.map(({ text }) => text).join('');
  if ('runs' in block) return readSaid(block.runs);
  if (block.kind === 'stanza') return block.lines.map(({ runs }) => readSaid(runs)).join('');
  if (block.kind === 'partTitle') return block.title;
  return 'text' in block && block.kind !== 'omission' ? block.text : block.kind;
}

/** Noms du pape et de l'évêque au Te ígitur : le moteur les écrit dans le texte, la clé n'en garde rien. */
const CANON_NAMES = /(papanostro).*?(etantistitenostro).*?(etomnibusorthodoxis)/u;

function writeKey(block: MassPageBlock): string {
  const words = normalize(readBlockText(block)).replace(CANON_NAMES, '$1$2$3');
  return block.kind === 'text' || block.kind === 'dropCap' ? words : `${block.kind}:${words}`;
}

const keys = new WeakMap<MassPageBlock, string>();

/** Clé d'un bloc, écrite une fois : la messe accompagnée la demande à plusieurs endroits, et à chaque réglage. */
export function keyOf(block: MassPageBlock): string {
  const key = keys.get(block) ?? writeKey(block);
  keys.set(block, key);
  return key;
}
