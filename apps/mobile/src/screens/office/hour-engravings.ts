/** Gravures posées dans le texte d'une heure : lesquelles, et devant quel bloc. Aucun texte ne change de place. Pur. */
import type { LiturgicalColor, OfficeHour } from '@vigilia/liturgy-engine';
import { findGospelGravure } from '../../gravures/choose-gravure.ts';
import type { GravureName } from '../../gravures/gravure-names.ts';
import type { FramePoint } from '../../gravures/place-in-frame.ts';
import type { ReadingBlock } from '../../reading/reading-types.ts';
import type { HourPageBlock } from './hour-page.ts';
import { nameGospelCanticle } from './hour-part-names.ts';

/** Gravure dans le texte. */
export type EngravingBlock = ReadingBlock & {
  readonly kind: 'engraving';
  readonly name: GravureName;
  /** Ce qu'il faut garder d'une gravure plus haute que son cadre ; sans lui, le milieu. */
  readonly focus?: FramePoint;
  /** Couleur du jour, qui donne l'encre ; `null` si elle n'est pas connue. */
  readonly color: LiturgicalColor | null;
};

type HourText = { readonly hour: OfficeHour; readonly color: LiturgicalColor | null };
/** Rang du bloc devant lequel une gravure se pose. */
type PlacedGravure = { readonly before: number; readonly name: GravureName };

/** Gravure en tête de chaque heure. */
export const HOUR_GRAVURES: Readonly<Record<OfficeHour, GravureName>> = {
  matins: 'choeur',
  lauds: 'matin',
  prime: 'matinee',
  terce: 'm-pentecote',
  sext: 'midi',
  none: 'm-crucifiement',
  vespers: 'soir',
  compline: 'nuit',
};

/** Ce qu'il faut garder de chacune dans un cadre plus bas qu'elle ; sans lui, le milieu. */
export const HOUR_FOCUS: Partial<Readonly<Record<GravureName, FramePoint>>> = {
  matin: [50, 45],
  matinee: [50, 70],
  midi: [50, 40],
  soir: [50, 55],
  nuit: [50, 60],
};

/** Cantiques de l'Évangile qui ont leur gravure, par leur nom dans la page. */
const CANTICLE_GRAVURES: Partial<Readonly<Record<OfficeHour, readonly [title: string | null, GravureName]>>> =
  {
    vespers: [nameGospelCanticle(232), 'm-visitation'],
    compline: [nameGospelCanticle(233), 'm-presentation'],
  };

/** Titre écrit par un bloc : celui d'une partie, d'un psaume, d'un cantique. */
function readTitle(block: HourPageBlock): string | null {
  if (block.kind === 'partTitle') return block.title;
  return block.kind === 'heading' ? block.text : null;
}

/** Pose les gravures d'une heure sous leurs titres, et celle de l'évangéliste devant la référence de son évangile. */
export function addEngravings(
  blocks: readonly HourPageBlock[],
  { hour, color }: HourText,
): (HourPageBlock | EngravingBlock)[] {
  const placed: PlacedGravure[] = [];
  const place = (before: number, name: GravureName | null) => {
    if (before >= 0 && name !== null) placed.push({ before, name });
  };
  /** Rang qui suit un titre ; -1 s'il n'y est pas, ou si rien ne se dit dessous. */
  const findAfter = (isWanted: (block: HourPageBlock) => boolean): number => {
    const index = blocks.findIndex(isWanted);
    const next = blocks[index + 1];
    return index < 0 || next === undefined || next.kind === 'omission' || next.kind === 'missing'
      ? -1
      : index + 1;
  };
  const findAfterPart = (partId: string) =>
    findAfter((block) => block.isPartTitle && block.partId === partId);

  if (hour === 'matins') {
    const isGospel = (block: HourPageBlock) =>
      block.kind === 'reference' && findGospelGravure(block.text) !== null;
    const gospel = blocks.findIndex(isGospel);
    const reference = blocks[gospel];
    place(findAfterPart('invitatory'), HOUR_GRAVURES.matins);
    if (reference?.kind === 'reference') place(gospel, findGospelGravure(reference.text));
    place(
      findAfter((block) => readTitle(block)?.startsWith('Te Deum') === true),
      'f-toussaint',
    );
  } else {
    const hymn = findAfterPart('hymn');
    // Une heure sans hymne (Jours saints, octave de Pâques) a sa gravure en tête des psaumes.
    place(hymn < 0 ? findAfterPart('psalmody') : hymn, HOUR_GRAVURES[hour]);
  }
  const [canticle, gravure] = CANTICLE_GRAVURES[hour] ?? [null, null];
  if (canticle !== null)
    place(
      findAfter((block) => readTitle(block) === canticle),
      gravure,
    );
  if (hour === 'compline') place(findAfterPart('marian-antiphon'), 'm-annonciation');

  return blocks.flatMap((block, index) => [
    ...placed.filter(({ before }) => before === index).map(({ name }) => createEngraving(block, name, color)),
    block,
  ]);
}

function createEngraving(
  { partId }: HourPageBlock,
  name: GravureName,
  color: LiturgicalColor | null,
): EngravingBlock {
  const focus = HOUR_FOCUS[name];
  return {
    ...{ id: `${partId}-engraving-${name}`, partId, isPartTitle: false, kind: 'engraving', name, color },
    ...(focus === undefined ? {} : { focus }),
  };
}
