/** Français d'un évangile dans le missel de la bibliothèque. Pur. */
import type { MassWords } from '../../companion/mass-words.ts';
import type { DisplayBlock } from '../../prayer-text/display-blocks.ts';
import { keyOf } from '../mass/companion-keys.ts';

type SaidBlock = Extract<DisplayBlock, { kind: 'text' | 'dropCap' }>;

const readRuns = ({ runs }: SaidBlock): string =>
  runs
    .filter(({ tone }) => tone !== 'rubric')
    .map(({ text }) => text)
    .join('');

/** « Sequéntia sancti Evangélii secúndum Lucam » : ce que le prêtre dit avant l'évangile. */
const isAnnouncement = (block: SaidBlock): boolean =>
  /^(?:Sequ[eé]ntia|In[ií]tium)\b/iu.test(readRuns(block).trim());

export type MissalGospel = {
  /** Vide si le missel ne la traduit pas. */
  readonly announcement: readonly string[];
  readonly paragraphs: readonly string[];
};

/** L'évangile du missel, en français ; `null` s'il en manque un morceau : le reste ne ferait pas un évangile. */
export function readMissalGospel(blocks: readonly DisplayBlock[], words: MassWords): MissalGospel | null {
  const translate = (block: SaidBlock) =>
    (words.french[`gospel|${keyOf(block)}`] ?? []).flatMap(([, paragraphs]) => paragraphs ?? []);
  const said = blocks.filter(
    (block): block is SaidBlock => block.kind === 'text' || block.kind === 'dropCap',
  );
  const body = said.filter((block) => !isAnnouncement(block)).map(translate);
  if (body.length === 0 || body.some((paragraphs) => paragraphs.length === 0)) return null;
  return { announcement: said.filter(isAnnouncement).flatMap(translate), paragraphs: body.flat() };
}
