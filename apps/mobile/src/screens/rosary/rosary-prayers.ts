/**
 * Prières d'un chapelet : leur nom, leur texte, et une seule par pas. Un chapelet de la bibliothèque en met parfois
 * plusieurs sur un même pas ; l'écran, lui, n'en montre jamais deux à la fois. Pur ; aucun mot d'une prière n'est écrit ici.
 */
import {
  findPrayer,
  type BeadChain,
  type CompanionPrayer,
  type CompanionRosary,
  type Devotions,
  type RosaryBeadStep,
} from '../../companion/texts.ts';
import type { RosaryPrayer } from '../../devotions/rosary-forms.ts';
import type { RosaryPrayerKey, RosaryTexts } from '../../library/library-types.ts';

type CommonPrayer = {
  /** Clé dans `Devotions` : le latin de la base de contenu est là. */
  readonly id: string;
  /** Clé dans les documents du chapelet, et dans les formes. */
  readonly key: RosaryPrayerKey;
  /** Nom du pas. */
  readonly title: string;
};

/** Prières que la base de contenu a. */
const COMMON_PRAYERS: readonly CommonPrayer[] = [
  { id: 'croix', key: 'sign-of-the-cross', title: 'Au nom du Père' },
  { id: 'credo', key: 'credo', title: 'Je crois en Dieu' },
  { id: 'pater', key: 'pater', title: 'Notre Père' },
  { id: 'ave', key: 'ave', title: 'Je vous salue, Marie' },
  { id: 'gloria', key: 'gloria-patri', title: 'Gloire au Père' },
];

/** Prière commune, ou `null` : les documents du chapelet la donnent seuls. */
export const findCommonPrayer = (prayer: RosaryPrayer): CommonPrayer | null =>
  COMMON_PRAYERS.find(({ key }) => key === prayer) ?? null;

type RosaryParagraphs = RosaryTexts['prayers'][RosaryPrayerKey]['paragraphs'];

/** Texte d'une prière des documents du chapelet : un alinéa par ligne. */
export const writeRosaryText = (paragraphs: RosaryParagraphs): string =>
  paragraphs.map((runs) => runs.map(({ text }) => text).join('')).join('\n');

/** Texte d'une prière, en latin et en français ; vide s'il manque. */
export type PrayerTongues = Pick<CompanionPrayer, 'latin' | 'french'>;

/**
 * Texte d'une prière d'un pas. Le français des documents du chapelet fait foi ; le latin vient des autres textes.
 * @param said Clé d'une prière connue, ou son texte même.
 * @param rosary Documents du chapelet, ou `null`.
 */
export function readRosaryPrayer(
  said: string,
  devotions: Devotions,
  rosary: RosaryTexts | null,
): PrayerTongues {
  const known = findPrayer(devotions, said);
  const key = COMMON_PRAYERS.find(({ id }) => id === said)?.key;
  const own = rosary === null || key === undefined ? '' : writeRosaryText(rosary.prayers[key].paragraphs);
  if (known !== null) return { latin: known.latin, french: own === '' ? known.french : own };
  return { latin: '', french: isPrayerId(said) ? own : said };
}

/** Ce qui se montre d'une prière, et que le lecteur d'écran lit : le même choix que `TwoTongues`. */
export function speakRosaryPrayer(
  { latin, french }: PrayerTongues,
  language: 'latin' | 'french' | 'both',
): string {
  const showsLatin = latin !== '' && (language !== 'french' || french === '');
  const showsFrench = french !== '' && (language !== 'latin' || latin === '');
  return [showsLatin ? latin : '', showsFrench ? french : ''].filter((text) => text !== '').join(' ');
}

/** Clé d'une prière (« pater ») et non son texte : une clé que rien ne connaît ne doit pas s'afficher. */
const isPrayerId = (said: string): boolean => /^[a-z][a-z-]*$/u.test(said);

/** Nom d'une prière connue ; `null` : c'est un texte, sans nom à lui. */
const namePrayer = (said: string, devotions: Devotions): string | null =>
  COMMON_PRAYERS.find(({ id }) => id === said)?.title ?? findPrayer(devotions, said)?.title ?? null;

const EDGE_NAMES = { first: 'Pour commencer', last: 'Pour finir' } as const;

/**
 * Pas d'un chapelet, une prière à la fois : celles qui se suivent restent sur le même grain, avec le même compte. Rien ne
 * se perd du nom du pas : « Pour finir » passe à côté du nom de la prière, comme le mystère.
 */
export function splitPrayers({ beads, steps }: BeadChain, devotions: Devotions): BeadChain {
  const last = steps.length - 1;
  return {
    beads,
    steps: steps.flatMap((step, rank) =>
      splitStep(step, devotions, rank === 0 ? EDGE_NAMES.first : rank === last ? EDGE_NAMES.last : ''),
    ),
  };
}

/** Un chapelet dont chaque pas n'a qu'une prière, dans chaque série. */
export function splitRosary(rosary: CompanionRosary, devotions: Devotions): CompanionRosary {
  const series = Object.entries(rosary.series).map(([key, chain]) => [key, splitPrayers(chain, devotions)]);
  return { ...rosary, series: Object.fromEntries(series) as CompanionRosary['series'] };
}

function splitStep(step: RosaryBeadStep, devotions: Devotions, edgeName: string): readonly RosaryBeadStep[] {
  // Une clé que rien ne connaît n'a pas de texte : elle ne fait pas un pas à elle seule.
  const said = step.prayers.filter((prayer) => !isPrayerId(prayer) || findPrayer(devotions, prayer) !== null);
  if (said.length < 2) return [said.length === step.prayers.length ? step : { ...step, prayers: said }];
  const names = said.map((prayer) => namePrayer(prayer, devotions));
  // Le nom du pas est celui d'une de ses prières (« Gloire au Père »), ou celui d'un moment (« Pour finir »).
  const titled = said.findIndex(
    (prayer, index) => names[index] === step.title || findPrayer(devotions, prayer)?.title === step.title,
  );
  const moment = titled >= 0 ? '' : step.title;
  const unnamed = moment === '' ? (edgeName === '' ? step.title : edgeName) : moment;
  let texts = 0;
  return said.map((prayer, index): RosaryBeadStep => {
    const name = index === titled ? step.title : (names[index] ?? null);
    if (name !== null) {
      return { ...step, title: name, place: step.place === '' ? moment : step.place, prayers: [prayer] };
    }
    texts += 1;
    return { ...step, title: texts === 1 ? unnamed : `${unnamed} (suite)`, prayers: [prayer] };
  });
}
