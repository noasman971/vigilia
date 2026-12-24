/** Repères de la messe : les lieux nommés dans une partie longue, où le fil et la feuille des parties mènent. */
import type { MassPartKey } from '@vigilia/liturgy-engine';
import { groupBlocks, textOf, type Block } from '@vigilia/text-markup';
import type { ReadingMark } from '../../reading/reading-types.ts';

/** Sous-repère : son nom, et le rang du bloc où il commence dans la partie. */
export type PlacedMark = Pick<ReadingMark, 'title' | 'titleLanguage'> & { readonly rank: number };

type MarkRule = Pick<ReadingMark, 'title' | 'titleLanguage'> & {
  /** Premiers mots de la prière. */
  readonly opening: RegExp;
};

const createRule = (
  title: string,
  opening: RegExp,
  titleLanguage: ReadingMark['titleLanguage'] = 'la',
): MarkRule => ({ title, titleLanguage, opening });

/** Repères de la maquette C. Les premiers mots servent à trouver la prière : ils ne sont jamais montrés. */
const MARK_RULES: Partial<Readonly<Record<MassPartKey, readonly MarkRule[]>>> = {
  'foot-of-the-altar': [createRule('Confiteor', /^Confíteor/), createRule('Aufer a nobis', /^Aufer a nobis/)],
  // Vigile pascale : son texte continu contient un canon, que ses propres titres ne détaillent pas.
  prelude: [createRule('Consécration', /^Qui prídie/, 'fr')],
  offertory: [createRule('Lavabo', /^Lavábo/), createRule('Orate, fratres', /^Oráte, fratres/)],
  preface: [createRule('Sanctus', /^Sanctus, Sanctus/)],
  canon: [
    createRule('Memento des vivants', /^Meménto, Dómine/, 'fr'),
    createRule('Communicantes', /^Communicántes/),
    createRule('Hanc igitur', /^Hanc ígitur/),
    // Le récit de la Cène commence avant les paroles.
    createRule('Consécration', /^Qui prídie/, 'fr'),
    createRule('Unde et memores', /^Unde et mémores/),
    createRule('Memento des défunts', /^Meménto étiam/, 'fr'),
    createRule('Nobis quoque', /^Nobis quoque/),
    createRule('Per ipsum', /^Per Ip/),
  ],
  'communion-preparation': [
    createRule('Pater', /^Pater noster/),
    createRule('Agnus Dei', /^Agnus Dei/),
    createRule('Domine, non sum dignus', /^Dómine, non sum dignus/),
    createRule('Ablutions', /^Quod ore súmpsimus/, 'fr'),
  ],
};

/** Groupes de l'écran, chacun avec ses blocs dans l'ordre. */
const listGroups = (blocks: readonly Block[]): Block[][] =>
  groupBlocks(blocks).map(({ paragraphs }) => paragraphs.flat());

/** Groupe où commence un repère : celui de la prière, rubrique qui l'annonce comprise. */
const findGroup = (groups: readonly Block[][], { opening }: MarkRule): Block[] | undefined =>
  groups.find((group) => group.some((block) => opening.test(textOf(block).trimStart())));

/** Titres écrits dans le texte même : leçons des Quatre-Temps, bénédictions, vigile pascale. */
const listHeadings = (blocks: readonly Block[]): PlacedMark[] =>
  blocks.flatMap((block, rank) => {
    const title = block.kind === 'heading' ? textOf(block).trim() : '';
    return title === '' ? [] : [{ title, titleLanguage: 'la' as const, rank }];
  });

/** Sous-repères d'une partie, dans l'ordre du texte. */
export function listPlacedMarks(key: MassPartKey, blocks: readonly Block[]): PlacedMark[] {
  const rules = MARK_RULES[key] ?? [];
  const groups = rules.length === 0 ? [] : listGroups(blocks);
  const named = rules.flatMap((rule): PlacedMark[] => {
    const start = findGroup(groups, rule)?.[0];
    if (start === undefined) return [];
    return [{ title: rule.title, titleLanguage: rule.titleLanguage, rank: blocks.indexOf(start) }];
  });
  return [...named, ...listHeadings(blocks)].sort((left, right) => left.rank - right.rank);
}
