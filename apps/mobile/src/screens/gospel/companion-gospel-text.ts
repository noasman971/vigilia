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

/** L'évangile finit au premier titre : le Jeudi saint, le lavement des pieds et ses antiennes le suivent. */
const keepGospel = (blocks: readonly DisplayBlock[]): readonly DisplayBlock[] => {
  const end = blocks.findIndex(({ kind }) => kind === 'heading');
  return end === -1 ? blocks : blocks.slice(0, end);
};

/** L'évangile du missel, en français ; `null` s'il en manque un morceau : le reste ne ferait pas un évangile. */
export function readMissalGospel(blocks: readonly DisplayBlock[], words: MassWords): MissalGospel | null {
  const translate = (block: SaidBlock) =>
    (words.french[`gospel|${keyOf(block)}`] ?? []).flatMap(([, paragraphs]) => paragraphs ?? []);
  const said = keepGospel(blocks).filter(
    (block): block is SaidBlock => block.kind === 'text' || block.kind === 'dropCap',
  );
  const body = said.filter((block) => !isAnnouncement(block)).map(translate);
  if (body.length === 0 || body.some((paragraphs) => paragraphs.length === 0)) return null;
  return { announcement: said.filter(isAnnouncement).flatMap(translate), paragraphs: body.flat() };
}
