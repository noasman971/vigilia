/**
 * D'une partie composée par le moteur aux passages du texte prié (`PrayerPassage`) : phrases réunies,
 * marques lues, jetons développés, et la place de chaque omission.
 */
import type { TextLookup } from '@vigilia/content-reader';
import type { MassBlock, MassOmission, MassPart, MassTextPiece } from '@vigilia/liturgy-engine';
import {
  parseMarkup,
  resolveTokens,
  type Block,
  type MarkupContext,
  type TokenResolver,
} from '@vigilia/text-markup';
import type { PrayerPassage } from '../../prayer-text/display-blocks.ts';

/** Omission, à placer avant le bloc de rang `rank` (compté dans toute la partie, depuis 0). */
export type PlacedOmission = { readonly omission: MassOmission; readonly rank: number };

export type MassPassage = PrayerPassage & {
  /** Vrai si un de ses mots est du jour. Faux pour ce qu'un propre appelle, bien que la page le montre avec lui. */
  readonly hasProperText: boolean;
};

/** Contenu d'une partie. Le rang d'un bloc est celui que `buildDisplayBlocks` met dans son identifiant. */
export type MassPartContent = {
  readonly passages: readonly MassPassage[];
  readonly omissions: readonly PlacedOmission[];
};

/** Phrase : un morceau, et ceux qui la continuent (`isJoined`). */
type Sentence = {
  readonly kind: 'sentence';
  readonly first: MassTextPiece;
  readonly others: readonly MassTextPiece[];
};

const PRAYERS_FILE = 'Ordo/Prayers';
const COMMON_PREFACE = 'Communis';

/** Section d'où vient un propre : elle dit à l'analyseur ce qui est titre de préface ou de mémoire. */
const SECTION_OF_TOKEN: Readonly<Record<string, string>> = {
  '&collect': 'Oratio',
  '&secreta': 'Secreta',
  '&postcommunio': 'Postcommunio',
  '&prefatio': 'Prefatio',
};

const HEADING_CONTEXT: MarkupContext = { domain: 'missa', parentheses: 'rubric' };

/** Fin d'un paragraphe de l'Ordo : le groupe qui suit prend son blanc. */
const PARAGRAPH_END: Block = { kind: 'separator', pieces: [], line: 1, lineCount: 1 };

function groupSentences(items: MassBlock['items']): (Sentence | MassOmission)[] {
  const groups: (Sentence | MassOmission)[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (item.kind === 'omission') groups.push(item);
    else if (item.isJoined && last?.kind === 'sentence')
      groups.splice(-1, 1, { ...last, others: [...last.others, item] });
    else groups.push({ kind: 'sentence', first: item, others: [] });
  }
  return groups;
}

/**
 * Réunit les lignes d'une phrase coupée. Un insert peut commencer par une rubrique (Hanc igitur de Pâques) :
 * elle passe avant la phrase, qui se lit alors d'un trait. Aucun mot ne change.
 */
function joinSentence(text: string, continuation: string): string {
  const before = text.split('\n');
  const after = continuation.split('\n');
  const firstSaid = after.findIndex((line) => !line.startsWith('!'));
  if (firstSaid < 0) return [text, ...after].join('\n');
  const rubrics = after.slice(0, firstSaid);
  return [
    ...before.slice(0, -1),
    ...rubrics,
    (before.at(-1) ?? '').replace(/~?$/, '~'),
    ...after.slice(firstSaid),
  ].join('\n');
}

const readSource = ({ first, others }: Sentence): string =>
  others.reduce((source, { text }) => joinSentence(source, text), first.text);

const readContext = ({ first: { parentheses, token } }: Sentence): MarkupContext => {
  const section = token === null ? undefined : SECTION_OF_TOKEN[token];
  return { domain: 'missa', parentheses, ...(section === undefined ? {} : { section }) };
};

/** La préface commune est de l'ordinaire : ni le mot « propre », ni la lettrine rouge (maquette C). */
const isProperPiece = ({ nature, token, sources }: MassTextPiece): boolean =>
  nature === 'proper' &&
  !(token === '&prefatio' && sources.every(({ section }) => section === COMMON_PREFACE));

/** Ligne de la consécration. */
const CONSECRATION = '!!!';

/**
 * Dit si une phrase se montre avec le propre qui la précède. Ce qu'il appelle (« Per Dóminum », « Glória
 * Patri », « Deo grátias ») en fait partie : le mot « ordinaire » n'y couperait la lecture que pour une réponse.
 * De même les paroles de la consécration après le « Qui prídie » propre du Jeudi saint : rien ne s'écrit entre
 * les deux.
 */
const continuesProper = ({ first }: Sentence): boolean =>
  first.token !== null || first.text.startsWith(CONSECRATION);

function readParagraph(block: MassBlock, resolve: TokenResolver): (MassPassage | MassOmission)[] {
  let isProper = false;
  const heading: MassPassage[] = [];
  if (block.title !== null) {
    const blocks = parseMarkup(`!! ${block.title}`, HEADING_CONTEXT);
    heading.push({ blocks, isProper: false, hasProperText: false });
  }
  const contents = groupSentences(block.items).map((item): MassPassage | MassOmission => {
    if (item.kind === 'omission') return item;
    const hasProperText = [item.first, ...item.others].some(isProperPiece);
    isProper = hasProperText || (isProper && continuesProper(item));
    const context = readContext(item);
    const blocks = resolveTokens(parseMarkup(readSource(item), context), resolve, context);
    return { blocks, isProper, hasProperText };
  });
  return [...heading, ...contents];
}

const isPassage = (content: MassPassage | MassOmission): content is MassPassage => 'blocks' in content;

/** Ajoute la fin de paragraphe au dernier passage : un passage de plus fausserait l'origine de la partie. */
function closeParagraph(contents: readonly (MassPassage | MassOmission)[]): (MassPassage | MassOmission)[] {
  const last = contents.findLastIndex(isPassage);
  return contents.map((content, index) =>
    index === last && isPassage(content)
      ? { ...content, blocks: [...content.blocks, PARAGRAPH_END] }
      : content,
  );
}

/** Lit une partie de la messe. */
export function readMassPart(part: Pick<MassPart, 'blocks'>, resolve: TokenResolver): MassPartContent {
  const passages: MassPassage[] = [];
  const omissions: PlacedOmission[] = [];
  let rank = 0;
  for (const content of part.blocks.flatMap((block) => closeParagraph(readParagraph(block, resolve)))) {
    if (isPassage(content)) {
      passages.push(content);
      rank += content.blocks.length;
    } else omissions.push({ omission: content, rank });
  }
  return { passages, omissions };
}

/**
 * Texte d'un jeton que le moteur aurait laissé : la prière commune de ce nom, si la base n'en a qu'une. Le
 * moteur les développe tous ; sans réponse, l'écran dit que le passage manque, il ne montre jamais « $Nom ».
 */
export const createTokenResolver =
  (texts: TextLookup): TokenResolver =>
  ({ sigil, name }) => {
    if (sigil !== '$') return null;
    const [variant, ...others] = texts.findVariants('missa', PRAYERS_FILE, name, 'la');
    return variant === undefined || variant.isDayDependent || others.length > 0 ? null : variant.text;
  };
