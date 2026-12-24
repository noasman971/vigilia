/** Tête de la page de la messe : son titre à elle (pas celui de l'office), son jour, ses particularités. Pur. */
import type { LiturgicalClassNumber, LiturgicalColor } from '@vigilia/liturgy-engine';
import { nameCelebration, type CelebrationName } from '../../liturgy/celebration-name.ts';
import { describeMassColorLine, type ColorLine } from '../../liturgy/color-lines.ts';
import type { DayView, MassSummary } from '../../liturgy/day-view.ts';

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
    choices: listChoices(day.masses, mass),
    isVerifiedYear: day.isVerifiedYear,
  };
}
