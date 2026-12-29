/**
 * Messe accompagnée : à chaque bloc latin, son français ; devant lui, l'attitude, le geste, la note. Rien n'est écrit ici :
 * tout vient de la bibliothèque, et un bloc sans français reste en latin, avec ses rubriques. Pur.
 */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import {
  hasMassNotes,
  POSTURES,
  type FrenchPiece,
  type MassAid,
  type MassNote,
  type MassWords,
  type Posture,
} from '../../companion/mass-words.ts';
import { isGravureName } from '../../gravures/gravure-names.ts';
import type { AppSettings } from '../../preferences/settings.ts';
import type { ReadingBlock } from '../../reading/reading-types.ts';
import { keyOf } from './companion-keys.ts';
import type { CanonPeople } from '../../dioceses/canon-people.ts';
import { cutRuns, cutSpoken, nameFrenchPeople, readFrenchWords } from './companion-text.ts';
import type { EngravingBlock } from './mass-engravings.ts';
import type { MassPageBlock } from './mass-page.ts';

/** Nom dit par la ligne « Communion des fidèles : ce texte manque » : la bibliothèque a ce texte, un titre suffit. */
const COMMUNION_LINE = '-omission-communion-of-the-faithful';
const COMMUNION_TITLE = 'Communion des fidèles';

/** Forme d'une traduction : celle du bloc latin qu'elle rend. */
export type FrenchForm = 'text' | 'signed' | 'cap' | 'consecration' | 'caption';

type AidContent =
  | { readonly kind: 'posture'; readonly text: string }
  | { readonly kind: 'gesture' | 'explanation' | 'frenchRubric' | 'serverCue'; readonly text: string }
  | { readonly kind: 'addedPrayer'; readonly latin: string | null; readonly text: string | null };

type FrenchContent = {
  readonly kind: 'french';
  readonly form: FrenchForm;
  /** Signe du bloc latin ; dit seulement si le français est seul. */
  readonly sign: string | null;
  readonly paragraphs: readonly string[];
  /** Vrai : le latin n'est pas montré. */
  readonly isAlone: boolean;
};

/** Bloc posé dans la messe à côté du latin. */
export type CompanionBlock = ReadingBlock & {
  readonly spaceBefore: number;
  readonly spoken: string;
} & (AidContent | FrenchContent);

export type AccompanySettings = Pick<
  AppSettings,
  | 'language'
  | 'massForm'
  | 'showGestures'
  | 'showExplanations'
  | 'showServerCues'
  | 'showRubrics'
  | 'popeName'
> &
  Pick<CanonPeople, 'bishopFrench'> & { readonly showEngravings: boolean };

/** Blancs de la maquette, en corps du texte prié. */
const SPACE_EM = {
  french: 0.14,
  latinAfterFrench: 0.62,
  posture: 0.48,
  gesture: 0.61,
  explanation: 0.7,
  frenchRubric: 0.66,
  serverCue: 0.61,
  addedPrayer: 0.6,
  engraving: 0.9,
  afterAid: 0.75,
  nextParagraph: 0.3,
  communion: 1.4,
} as const;

type NoteKind = 'gesture' | 'explanation' | 'frenchRubric' | 'serverCue';
const NOTE_KINDS: Readonly<Record<'g' | 'n' | 'r' | 's', NoteKind>> = {
  g: 'gesture',
  n: 'explanation',
  r: 'frenchRubric',
  s: 'serverCue',
};

type Shown = MassPageBlock | EngravingBlock | CompanionBlock;

/** Français d'une oraison, en attente de sa conclusion ; `id` : celui du bloc latin. */
type Deferred = {
  readonly id: string;
  readonly block: MassPageBlock;
  readonly paragraphs: readonly string[];
};

/** Conclusions d'une oraison, en lettres seules (`keyOf`) : « Per Dóminum nostrum », « Per eúndem », « Qui vivis »… */
const CONCLUSION =
  /^(?:per(?:eundem|eumdem)?(?:christum)?dominumnostrum|quitecumvivit|quivivisetregnas|quicumpatre)/u;

const isConclusion = (block: MassPageBlock): boolean =>
  block.kind === 'text' && CONCLUSION.test(keyOf(block));

/** Alléluias qui finissent un texte français. */
const LAST_ALLELUIAS = /(?:\s*alleluia\s*[,.;:!]*)+$/iu;
const isAlleluiasOnly = (block: MassPageBlock): boolean => /^(?:alleluia)+$/u.test(keyOf(block));

/**
 * Un vieux livre donne son français d'un trait. Quand une note coupe le latin devant l'Alléluia, le français se coupe au même
 * endroit ; `null` : il ne le peut pas.
 */
function cutBeforeAlleluia(
  [piece]: readonly FrenchPiece[],
  latin: readonly MassPageBlock[],
): readonly FrenchPiece[] | null {
  const last = latin.at(-1);
  const text = piece?.[1]?.join('\n');
  if (text === undefined || latin.length !== 2 || last === undefined || !isAlleluiasOnly(last)) return null;
  const alleluias = LAST_ALLELUIAS.exec(text);
  if (alleluias === null || alleluias.index === 0) return null;
  return [
    [0, text.slice(0, alleluias.index).split('\n')],
    [0, [alleluias[0].trim()]],
  ];
}

/** Vrai : ce français s'interrompt, puis reprend. Le livre n'a pas quelques mots du latin. */
function hasGap(french: readonly FrenchPiece[] | undefined): french is readonly FrenchPiece[] {
  const isSaid = (french ?? []).map(([, paragraphs]) => paragraphs !== null);
  return isSaid.slice(isSaid.indexOf(true), isSaid.lastIndexOf(true)).includes(false);
}

type Accompaniment = {
  readonly blocks: readonly Shown[];
  /** Bloc qui tient la place d'un bloc caché : les repères y vont. */
  readonly standIns: ReadonlyMap<string, string>;
};

function selectForm(block: MassPageBlock): FrenchForm {
  if (block.kind === 'signed') return 'signed';
  if (block.kind === 'dropCap') return 'cap';
  if (block.kind === 'consecration' || block.kind === 'caption') return block.kind;
  return 'text';
}

const isLatinRubric = ({ kind }: MassPageBlock) => kind === 'rubric';

/** Aides d'un bloc : pour chaque morceau, son nombre de lettres et ce qui se pose devant lui. */
type BlockAids = MassWords['aids'][string];

/** Vrai : cette aide se montre à cette messe, basse ou chantée. */
const isForMass = ([, mass]: MassAid, massForm: AppSettings['massForm']) =>
  mass === '' || (mass === 'b') === (massForm === 'low');

/**
 * Pose le français et les aides.
 * @param anchors La messe avec ses rubriques : les aides s'y accrochent, même si elles sont cachées.
 * @param shownBlocks La même, comme les réglages la montrent.
 */
export function accompany(
  anchors: readonly MassPageBlock[],
  shownBlocks: readonly MassPageBlock[],
  words: MassWords,
  settings: AccompanySettings,
  color: LiturgicalColor,
): Accompaniment {
  const { language } = settings;
  const hasNotes = hasMassNotes(words);
  // Sans les notes, le choix entre basse et chantée ne se montre pas : il ne doit rien ôter.
  const massForm = hasNotes ? settings.massForm : 'low';
  const shownById = new Map(shownBlocks.map((block) => [block.id, block]));
  const anchorIds = new Set(anchors.map(({ id }) => id));
  const blocks: Shown[] = [];
  const standIns = new Map<string, string>();
  const waiting: string[] = [];
  const counts = new Map<string, number>();
  const keys = anchors.map((anchor) => `${anchor.partId}|${keyOf(anchor)}`);
  const totals = new Map<string, number>();
  for (const key of keys) totals.set(key, (totals.get(key) ?? 0) + 1);
  let posture: Posture | null = null;
  const conclusion: { awaited: Deferred | null } = { awaited: null };

  const add = (block: Shown) => {
    const previous = blocks.at(-1);
    const spaceBefore = selectSpace(block, previous, language);
    blocks.push(spaceBefore === null ? block : { ...block, spaceBefore });
    for (const id of waiting.splice(0)) standIns.set(id, block.id);
  };
  const addFrench = (id: string, latin: MassPageBlock, printed: readonly string[]) => {
    if (language === 'latin') return;
    const paragraphs = printed.map((text) => nameFrenchPeople(text, latin.spoken, settings));
    if (isLatinRubric(latin)) {
      const text = paragraphs.join(' ');
      const place = { id: `${id}-fr`, partId: latin.partId, isPartTitle: false };
      const spoken = readFrenchWords(text);
      add({ ...place, kind: 'frenchRubric', text, spoken, spaceBefore: SPACE_EM.frenchRubric });
      return;
    }
    const isAlone = language === 'french';
    add({
      ...{ id: `${id}-fr`, partId: latin.partId, isPartTitle: false, kind: 'french' },
      ...{ form: selectForm(latin), sign: latin.kind === 'signed' ? latin.sign : null },
      ...{ paragraphs: paragraphs.flatMap((text) => text.split('\n')), isAlone },
      spaceBefore: isAlone && 'spaceBefore' in latin ? latin.spaceBefore : SPACE_EM.french,
      spoken: paragraphs.map(readFrenchWords).join(' '),
    });
  };
  const addAids = (id: string, partId: string, aids: readonly MassAid[]) => {
    const placed = aids.filter((aid) => isForMass(aid, massForm));
    placed.forEach((aid, rank) => {
      const place = { id: `${id}-aid-${rank}`, partId, isPartTitle: false };
      if (aid[0] === -1) {
        const next = (massForm === 'low' ? aid[2] : aid[3]) as Posture;
        if (next === posture) return;
        posture = next;
        const text = POSTURES[next];
        if (settings.showGestures)
          add({ ...place, kind: 'posture', spaceBefore: SPACE_EM.posture, text, spoken: text });
        return;
      }
      const note = words.notes[aid[0]];
      const block = note === undefined ? null : describeNote(note, settings, color);
      if (block !== null) add({ ...place, ...block });
    });
  };

  /** Vrai : une rubrique française prend la place de cette rubrique latine. Sans elle, le latin reste. */
  const hasFrenchRubric = (aids: BlockAids) =>
    language !== 'latin' &&
    aids.some(([, own]) => own.some((aid) => isForMass(aid, massForm) && words.notes[aid[0]]?.kind === 'r'));

  /** Pose sous son latin le français d'une oraison que sa conclusion ne suit pas (deux oraisons, une conclusion). */
  const release = (held: Deferred | null) => {
    if (held !== null) addFrench(held.id, held.block, held.paragraphs);
  };

  /** Vrai : l'oraison que cette conclusion achève a un français. Une rubrique peut les séparer. */
  const hasFrenchBefore = (place: number): boolean => {
    let before = place - 1;
    while (before >= 0 && isLatinRubric(anchors[before] as MassPageBlock)) before -= 1;
    const pieces = words.french[keys[before] ?? ''];
    return pieces?.some(([, paragraphs]) => paragraphs !== null) === true;
  };

  for (const [place, anchor] of anchors.entries()) {
    const { id, partId } = anchor;
    if (massForm === 'sung' && partId === 'leonine-prayers') continue;
    const key = keys[place] ?? '';
    const rank = (counts.get(key) ?? 0) + 1;
    counts.set(key, rank);
    const aids =
      words.aids[`${key}|${rank}`] ?? words.aids[`${key}|${rank - 1 - (totals.get(key) ?? 0)}`] ?? [];
    const french = words.french[key] ?? findDatedFrench(words, key, anchor, anchors[place + 1]);
    const shown = shownById.get(id);
    const isHidden = shown === undefined || (isLatinRubric(anchor) && hasFrenchRubric(aids));
    const whole = isHidden ? undefined : hasNotes ? nameCommunion(shown) : shown;
    // Rien ne coupe ce latin, mais son français s'interrompt : les mots qui manquent se lisent seuls, en latin.
    const cut =
      whole === undefined
        ? [undefined]
        : cutBlock(whole, aids.length < 2 && language !== 'latin' && hasGap(french) ? french : aids);
    const isOneBreath = cut.length > 1 && french?.length === 1;
    const matched = isOneBreath
      ? cutBeforeAlleluia(french, cut as readonly MassPageBlock[])
      : (french ?? null);
    // Un français d'un trait qui ne peut suivre la coupe : le latin reste entier, et les aides suivantes se posent après.
    const pieces = isOneBreath && matched === null ? [whole] : cut;
    const isCut = pieces.length > 1;
    const joined = joinFrench(french);
    // Le français d'une oraison attend la fin de sa conclusion : les deux ne font qu'une phrase.
    const endsOration = !isHidden && !isCut && (joined?.[1] ?? null) === null && isConclusion(anchor);
    // Une oraison restée en latin garde sa conclusion en latin : une seule phrase, une seule langue.
    const isLeftInLatin = isConclusion(anchor) && !hasFrenchBefore(place);
    const held = endsOration ? conclusion.awaited : null;
    if (!endsOration) release(conclusion.awaited);
    conclusion.awaited = null;
    // Rubriques cachées : « propre » s'annonce un bloc plus loin que dans les ancres.
    const nature = shownById.get(`${id}-nature`);
    if (nature !== undefined && !anchorIds.has(nature.id)) add(nature);
    waiting.push(id);
    pieces.forEach((piece, index) => {
      const pieceId = index === 0 ? id : `${id}-${index}`;
      addAids(pieceId, partId, aids[index]?.[1] ?? []);
      if (piece === undefined) return;
      const [, found = null, isAfter] = (isCut ? matched?.[index] : joined) ?? [];
      const own = isLeftInLatin ? null : found;
      const { block, paragraphs } = held ?? { block: piece, paragraphs: own };
      const isTranslated = paragraphs !== null && language === 'french';
      if (!isTranslated) add({ ...piece, id: pieceId });
      if (paragraphs === null) return;
      const waits = held === null && isAfter === 1 && index === pieces.length - 1;
      if (waits) conclusion.awaited = { id: pieceId, block, paragraphs };
      else addFrench(pieceId, block, paragraphs);
    });
    for (let index = pieces.length; index < cut.length; index += 1)
      addAids(`${id}-${index}`, partId, aids[index]?.[1] ?? []);
    // Un titre ne se coupe pas : son second morceau est ce qui se lit dessous.
    if (anchor.isPartTitle) addAids(`${id}-under`, partId, aids[1]?.[1] ?? []);
  }
  release(conclusion.awaited);
  return { blocks, standIns };
}

function nameCommunion(block: MassPageBlock): MassPageBlock {
  if (block.kind !== 'omission' || !block.id.endsWith(COMMUNION_LINE)) return block;
  const { id, partId } = block;
  const place = { id, partId, isPartTitle: false, spaceBefore: SPACE_EM.communion };
  return { ...place, kind: 'heading', text: COMMUNION_TITLE, language: 'fr', spoken: COMMUNION_TITLE };
}

/** Le titre d'une lecture porte sa référence : « Épître de saint Paul aux Galates 4, 1-7 ». */
function findDatedFrench(
  words: MassWords,
  key: string,
  anchor: MassPageBlock,
  next: MassPageBlock | undefined,
): readonly FrenchPiece[] | undefined {
  if (anchor.partId !== 'epistle' || anchor.kind !== 'text') return undefined;
  if (next?.kind !== 'reference') return undefined;
  return words.french[`${key}#${(next.text.match(/\d+/gu) ?? []).join('-')}`];
}

/** Français d'un bloc que rien ne coupe ce jour-là : ses morceaux à la suite. */
function joinFrench(french: readonly FrenchPiece[] | undefined): FrenchPiece | undefined {
  const [first, ...others] = french ?? [];
  if (first === undefined || others.length === 0) return first;
  const paragraphs = [first, ...others].flatMap(([, texts]) => texts ?? []);
  const isAfter = others.at(-1)?.[2];
  return [first[0], paragraphs.length === 0 ? null : [paragraphs.join(' ')], isAfter];
}

/** Morceaux d'un bloc : un seul, sauf si un geste ou une note se glisse dans son texte, ou si son français s'interrompt. */
function cutBlock(block: MassPageBlock, cuts: BlockAids | readonly FrenchPiece[]): readonly MassPageBlock[] {
  const sizes = cuts.map(([letters]) => letters);
  if (sizes.length < 2 || !('runs' in block)) return [block];
  const pieces = cutRuns(block.runs, sizes);
  const words = cutSpoken(block.spoken, pieces);
  return pieces.map((runs, index) => {
    const spoken = words[index] ?? '';
    if (index === 0) return { ...block, runs, spoken };
    const { id, partId } = block;
    return {
      ...{ id, partId, isPartTitle: false, kind: 'text', runs, spoken },
      spaceBefore: SPACE_EM.nextParagraph,
    };
  });
}

function describeNote({ kind, text, latin }: MassNote, settings: AccompanySettings, color: LiturgicalColor) {
  if (kind === 'i') {
    if (!settings.showEngravings || !isGravureName(text)) return null;
    return { kind: 'engraving', gravure: text, color, spaceBefore: SPACE_EM.engraving } as const;
  }
  if (kind === 't') {
    const { language } = settings;
    return {
      kind: 'addedPrayer',
      spaceBefore: SPACE_EM.addedPrayer,
      latin: language === 'french' ? null : (latin ?? null),
      text: language === 'latin' ? null : text,
      spoken: readFrenchWords(language === 'latin' ? (latin ?? '') : text),
    } as const;
  }
  const isShown = {
    g: settings.showGestures,
    n: settings.showExplanations,
    r: settings.showRubrics && settings.language !== 'latin',
    s: settings.showServerCues,
  }[kind];
  if (!isShown) return null;
  const name = NOTE_KINDS[kind];
  return { kind: name, spaceBefore: SPACE_EM[name], text, spoken: readFrenchWords(text) } as const;
}

const AID_KINDS: ReadonlySet<Shown['kind']> = new Set([
  'posture',
  'gesture',
  'explanation',
  'serverCue',
  'engraving',
]);

/** Blanc qui dépend de ce qui précède ; `null` : le blanc du bloc ne change pas. */
function selectSpace(block: Shown, previous: Shown | undefined, language: AppSettings['language']) {
  if (previous === undefined || block.kind === 'partTitle') return null;
  if (AID_KINDS.has(previous.kind)) return SPACE_EM.afterAid;
  const isLatin = !AID_KINDS.has(block.kind) && block.kind !== 'french' && block.kind !== 'frenchRubric';
  return language === 'both' && isLatin && previous.kind === 'french' ? SPACE_EM.latinAfterFrench : null;
}
