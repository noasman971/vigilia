/**
 * Couleurs du jour en toutes lettres. Une seule ligne d'ordinaire ; deux quand l'office et la messe n'ont
 * pas la même couleur, ou quand l'un des deux en change en route (Rameaux, Vendredi saint, vigiles de Pâques
 * et de la Pentecôte). Les couleurs viennent du moteur ; ici, seulement les mots.
 */
import type { ColorPartId, LiturgicalColor } from '@vigilia/liturgy-engine';
import { capitalize, COLOR_NAMES, formatColorName } from '../ui/liturgical-words.ts';
import { nameCelebration } from './celebration-name.ts';
import type { ColorView, DayView, MassSummary } from './day-view.ts';

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** Entre deux faits d'une même ligne : le point reste au bout de la sienne, jamais en tête de la suivante. */
export const FACT_SEPARATOR = `${NO_BREAK_SPACE}· `;

/** Une ligne : sa pastille et ses mots. */
export type ColorLine = {
  readonly color: LiturgicalColor;
  readonly allowedColor: LiturgicalColor | null;
  readonly text: string;
};

/** Dit quand une partie a sa couleur ; vide : la couleur du début, ou celle que le sujet nomme déjà. */
const PART_WORDS: Readonly<Record<ColorPartId, string>> = {
  'blessing-and-procession': 'à la bénédiction et à la procession',
  mass: 'à la messe',
  'liturgical-action': '',
  communion: 'à la communion',
  'rites-before-mass': '',
  exsultet: 'à l’Exsultet',
  'baptismal-promises': 'aux promesses du baptême',
  'hours-before-mass': '',
  'hours-from-mass': 'à partir de la messe',
};

const joinWords = (words: readonly string[]): string =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} et ${words.at(-1)}`;

/** Parties réunies par couleur, dans l'ordre où chaque couleur paraît. */
function groupPartsByColor(view: ColorView): ReadonlyMap<LiturgicalColor, readonly ColorPartId[]> {
  const groups = new Map<LiturgicalColor, ColorPartId[]>();
  for (const { part, color } of view.parts) groups.set(color, [...(groups.get(color) ?? []), part]);
  return groups;
}

/**
 * Couleurs d'un office ou d'une messe, au milieu d'une phrase : « violet », « violet ou rose », « noir, puis
 * violet à la communion ». « puis » suppose une seule partie : à la vigile pascale, le violet revient après
 * l'Exsultet, donc les parties blanches sont énumérées.
 * @param view Couleur calculée.
 * @param subject Nom déjà écrit devant (« Messe ») : sa partie ne se répète pas.
 */
export function describeColors(view: ColorView, subject: string): string {
  const groups = [...groupPartsByColor(view)];
  if (groups.length < 2) {
    const name = COLOR_NAMES[view.color];
    return view.allowedColor === null ? name : `${name} ou ${COLOR_NAMES[view.allowedColor]}`;
  }
  return groups
    .map(([color, parts], index) => {
      const words = parts.map((part) => (part === 'mass' && subject === 'Messe' ? '' : PART_WORDS[part]));
      const phrase = [COLOR_NAMES[color], joinWords(words.filter((word) => word !== ''))];
      const link = index === 0 ? '' : parts.length === 1 ? ', puis ' : ' ; ';
      return link + phrase.filter((word) => word !== '').join(' ');
    })
    .join('');
}

const startColor = (view: ColorView): LiturgicalColor => view.parts[0]?.color ?? view.color;

const isSameColor = (first: ColorView | null, second: ColorView | null): boolean =>
  first?.color === second?.color && first?.allowedColor === second?.allowedColor;

/** Vrai si une seule ligne dit tout : l'office et chaque messe ont la même couleur, sans parties. */
function hasOneColor({ color, masses }: Pick<DayView, 'color' | 'masses'>): boolean {
  const views = [color, ...masses.map((mass) => mass.color)];
  return views.every((view) => isSameColor(view, color) && (view?.parts.length ?? 0) === 0);
}

function describeLine(subject: string, view: ColorView): ColorLine {
  const text = `${subject} : ${describeColors(view, subject)}`;
  return { color: startColor(view), allowedColor: view.allowedColor, text };
}

/** Une ligne par couleur de messe ; « Messes » si toutes ont la même (Jeudi saint). */
function describeMassLines(day: Pick<DayView, 'dayOfWeek' | 'masses'>): readonly ColorLine[] {
  const colored = day.masses.filter(
    (mass): mass is MassSummary & { color: ColorView } => mass.color !== null,
  );
  const [first] = colored;
  if (first === undefined) return [];
  if (colored.length > 1 && colored.every((mass) => isSameColor(mass.color, first.color))) {
    return [describeLine('Messes', first.color)];
  }
  return colored.map((mass, index) =>
    describeLine(
      colored.length > 1 ? `Messe ${index + 1}` : nameCelebration(mass, day.dayOfWeek),
      mass.color,
    ),
  );
}

/**
 * Lignes de couleur d'un jour, la principale d'abord.
 * @returns Une ligne (« Violet ou rose »), ou celle de l'office puis celles des messes ; vide si le moteur
 *   n'a trouvé aucune couleur.
 */
export function describeColorLines(
  day: Pick<DayView, 'color' | 'dayOfWeek' | 'masses'>,
): readonly ColorLine[] {
  if (hasOneColor(day)) {
    if (day.color === null) return [];
    const { color, allowedColor } = day.color;
    return [{ color, allowedColor, text: formatColorName(color, allowedColor) }];
  }
  const office = day.color === null ? [] : [describeLine('Office', day.color)];
  return [...office, ...describeMassLines(day)];
}

/** Ligne de couleur d'une heure de l'office : « Blanc » ; `null` sans couleur calculée. */
export function describeOfficeColorLine(view: ColorView | null): ColorLine | null {
  if (view === null) return null;
  const text = capitalize(describeColors(view, 'Office'));
  return { color: startColor(view), allowedColor: view.allowedColor, text };
}

/** Ligne de couleur d'une messe seule : « Noir, puis violet à la communion » ; `null` sans couleur calculée. */
export function describeMassColorLine(
  mass: Pick<MassSummary, 'color' | 'isFullText'>,
  dayOfWeek: DayView['dayOfWeek'],
): ColorLine | null {
  if (mass.color === null) return null;
  const text = capitalize(describeColors(mass.color, nameCelebration(mass, dayOfWeek)));
  return { color: startColor(mass.color), allowedColor: mass.color.allowedColor, text };
}

/**
 * Couleur de la lampe d'Aujourd'hui : celle du jour. Le Vendredi saint, c'est le violet de l'office (maquette C) ;
 * la page de l'action liturgique, qui commence en noir, a sa lampe éteinte.
 */
export function selectLampColor(day: Pick<DayView, 'color'>): LiturgicalColor | null {
  return day.color === null ? null : startColor(day.color);
}
