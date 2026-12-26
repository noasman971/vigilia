/** Tête de la page de la messe : son titre à elle (pas celui de l'office), son jour, ses particularités. Pur. */
import type { ComposedOrdinary, LiturgicalClassNumber, LiturgicalColor } from '@vigilia/liturgy-engine';
import { nameCelebration, type CelebrationName } from '../../liturgy/celebration-name.ts';
import { describeMassColorLine, type ColorLine } from '../../liturgy/color-lines.ts';
import type { DayView, MassSummary } from '../../liturgy/day-view.ts';
import { hasGloriaInCollectPart } from '../../liturgy/moved-gloria.ts';
import { CLASS_WORDS } from '../../ui/liturgical-words.ts';

/** Une des messes du jour, dans la liste où l'on choisit. */
export type MassChoice = {
  readonly massNumber: number;
  readonly title: string;
  /** Nom latin (« forma brevior »), si une autre messe du jour a le même titre ; `null` sinon. */
  readonly form: string | null;
  readonly isShown: boolean;
};

export type MassHeading = {
  readonly date: string;
  readonly massNumber: number;
  readonly title: string;
  readonly celebration: CelebrationName;
  readonly colorLine: ColorLine | null;
  /** Couleur de la lampe ; noir : éteinte, le Vendredi saint, aux messes des défunts, ou sans couleur calculée. */
  readonly lampColor: LiturgicalColor;
  readonly classNumber: LiturgicalClassNumber | null;
  readonly commemorationTitles: readonly string[];
  readonly untitledCommemorationCount: number;
  /** Titre latin de la préface, ou `null`. */
  readonly prefaceTitle: string | null;
  /** « Gloria, sans Credo. » ; `null` pour un texte continu, ou une messe qui ne se compose pas. */
  readonly chants: string | null;
  /** Messes du jour ; vide s'il n'y en a qu'une. */
  readonly choices: readonly MassChoice[];
  readonly isVerifiedYear: boolean;
};

function listChoices(masses: readonly MassSummary[], shown: MassSummary): readonly MassChoice[] {
  if (masses.length < 2) return [];
  return masses.map(({ massNumber, title, choice }) => {
    const isShared = masses.some((other) => other.massNumber !== massNumber && other.title === title);
    return { massNumber, title, form: isShared ? choice : null, isShown: massNumber === shown.massNumber };
  });
}

/** Tête de la page d'une messe. `prefaceTitle` : titre latin de sa préface, ou `null`. */
export function describeMassHeading(
  day: DayView,
  mass: MassSummary,
  prefaceTitle: string | null,
): MassHeading {
  return {
    date: day.date,
    massNumber: mass.massNumber,
    title: mass.title,
    celebration: nameCelebration(mass, day.dayOfWeek),
    colorLine: describeMassColorLine(mass, day.dayOfWeek),
    lampColor: mass.color?.color ?? 'black',
    classNumber: mass.classNumber,
    commemorationTitles: mass.commemorationTitles,
    untitledCommemorationCount: mass.untitledCommemorationCount,
    prefaceTitle,
    chants: null,
    choices: listChoices(day.masses, mass),
    isVerifiedYear: day.isVerifiedYear,
  };
}

/** Gloria et Credo d'une messe, en une phrase ; `null` les Vendredi et Samedi saints, au texte continu. */
export function describeChants(mass: ComposedOrdinary): string | null {
  if (mass.isFullText) return null;
  const isSaid = (wanted: 'gloria' | 'creed') =>
    mass.parts.some(({ key, omission }) => key === wanted && omission === null);
  const hasCredo = isSaid('creed');
  if (isSaid('gloria') || hasGloriaInCollectPart(mass))
    return hasCredo ? 'Gloria, Credo.' : 'Gloria, sans Credo.';
  return hasCredo ? 'Credo, sans Gloria.' : 'Sans Gloria ni Credo.';
}

/** Dernière ligne du feuillet, à l'écran et pour le lecteur d'écran : « Rouge, 2ᵉ classe. Gloria, Credo. » */
export function describeSheetLine({
  colorLine,
  classNumber,
  chants,
}: Pick<MassHeading, 'colorLine' | 'classNumber' | 'chants'>) {
  const color = colorLine?.text ?? 'Couleur non déterminée';
  const write = (classWords: string | undefined) => {
    const facts = classWords === undefined ? color : `${color}, ${classWords}`;
    return chants === null ? `${facts}.` : `${facts}. ${chants}`;
  };
  const words = classNumber === null ? undefined : CLASS_WORDS[classNumber];
  return { written: write(words?.written), spoken: write(words?.spoken) };
}
