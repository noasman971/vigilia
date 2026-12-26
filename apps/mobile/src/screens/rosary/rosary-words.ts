/**
 * Mots du chapelet : ce que la page montre et ce que le lecteur d'écran dit, à chaque pas. Pur.
 *
 * Les noms des mystères sont ceux de la maquette acceptée le 26 décembre 2026 (ADR 0012, point 3) ; les cinq lumineux
 * suivent le même style.
 */
import {
  hasLatinText,
  type BeadCount,
  type LatinRosaryPrayer,
  type RosaryPrayer,
} from '../../devotions/rosary-forms.ts';
import {
  MYSTERY_SERIES,
  type Decade,
  type MysterySeries,
  type MysteryStep,
  type PrayerStep,
} from '../../devotions/rosary-steps.ts';
import type { RosaryTexts } from '../../library/library-types.ts';
import type { AppSettings } from '../../preferences/settings.ts';

/** Noms des quatre séries. À valider par le propriétaire. */
export const SERIES_NAMES: Readonly<Record<MysterySeries, string>> = {
  joyful: 'Mystères joyeux',
  sorrowful: 'Mystères douloureux',
  glorious: 'Mystères glorieux',
  luminous: 'Mystères lumineux',
};

/** Les mêmes, à côté du mot « Mystères ». */
export const SERIES_LABELS: Readonly<Record<MysterySeries, string>> = {
  joyful: 'Joyeux',
  sorrowful: 'Douloureux',
  glorious: 'Glorieux',
  luminous: 'Lumineux',
};

/** Choix de la série, dans l'ordre de `MYSTERY_SERIES`. */
export const SERIES_CHOICES = MYSTERY_SERIES.map((value) => ({ value, label: SERIES_LABELS[value] }));

/** Nom de l'autre chapelet. */
export const MERCY_NAME = 'Chapelet de la Miséricorde';

const DECADE_NAMES: Readonly<Record<Decade, string>> = {
  1: 'Première dizaine',
  2: 'Deuxième dizaine',
  3: 'Troisième dizaine',
  4: 'Quatrième dizaine',
  5: 'Cinquième dizaine',
};

/** En toutes lettres : la police des titres n'a pas l'exposant de « 3ᵉ ». */
const MYSTERY_RANKS: Readonly<Record<Decade, string>> = {
  1: 'Premier mystère',
  2: 'Deuxième mystère',
  3: 'Troisième mystère',
  4: 'Quatrième mystère',
  5: 'Cinquième mystère',
};

const lowerFirst = (words: string): string => words.charAt(0).toLowerCase() + words.slice(1);

const MYSTERY_NAMES: Readonly<Record<MysterySeries, Readonly<Record<Decade, string>>>> = {
  joyful: {
    1: 'L’Annonciation',
    2: 'La Visitation',
    3: 'La Nativité',
    4: 'La Présentation au Temple',
    5: 'Le Recouvrement de Jésus au Temple',
  },
  sorrowful: {
    1: 'L’Agonie au jardin des Oliviers',
    2: 'La Flagellation',
    3: 'Le Couronnement d’épines',
    4: 'Le Portement de la Croix',
    5: 'Le Crucifiement et la mort de Jésus',
  },
  glorious: {
    1: 'La Résurrection',
    2: 'L’Ascension',
    3: 'La Pentecôte',
    4: 'L’Assomption de la Vierge Marie',
    5: 'Le Couronnement de la Vierge Marie',
  },
  luminous: {
    1: 'Le Baptême de Jésus',
    2: 'Les Noces de Cana',
    3: 'L’Annonce du Royaume',
    4: 'La Transfiguration',
    5: 'L’Institution de l’Eucharistie',
  },
};

/** Nom d'un mystère : « La Visitation ». */
export const nameMystery = (series: MysterySeries, decade: Decade): string => MYSTERY_NAMES[series][decade];

/** Son rang, avec sa série : « Deuxième mystère joyeux ». */
export const describeMystery = (series: MysterySeries, decade: Decade): string =>
  `${MYSTERY_RANKS[decade]} ${lowerFirst(SERIES_LABELS[series])}`;

/** Langue et textes d'un chapelet. Sans `rosary`, l'app n'a que le latin. */
export type RosaryVoice = {
  readonly language: AppSettings['rosaryLanguage'];
  readonly rosary: RosaryTexts | null;
};

/** Nom d'une prière, et la langue de ce nom. */
export type PrayerTitle = { readonly title: string; readonly language: 'fr' | 'la' };

const LATIN_TITLES: Readonly<Record<LatinRosaryPrayer, PrayerTitle>> = {
  'sign-of-the-cross': { title: 'Signe de la croix', language: 'fr' },
  credo: { title: 'Credo', language: 'la' },
  pater: { title: 'Pater', language: 'la' },
  ave: { title: 'Ave', language: 'la' },
  'gloria-patri': { title: 'Gloria Patri', language: 'la' },
};

const FRENCH_TITLES: Readonly<Record<LatinRosaryPrayer | 'grace', string>> = {
  'sign-of-the-cross': 'Signe de la croix',
  credo: 'Je crois en Dieu',
  pater: 'Notre Père',
  ave: 'Je vous salue, Marie',
  'gloria-patri': 'Gloire au Père',
  grace: 'Grâces du mystère',
};

/** Nom d'une prière : en latin si son texte latin vient d'abord, sinon en français. */
export function nameRosaryPrayer(prayer: RosaryPrayer, { language, rosary }: RosaryVoice): PrayerTitle {
  if (hasLatinText(prayer) && (language !== 'french' || rosary === null)) return LATIN_TITLES[prayer];
  if (hasLatinText(prayer) || prayer === 'grace') return { title: FRENCH_TITLES[prayer], language: 'fr' };
  return { title: rosary?.prayers[prayer].title ?? '', language: 'fr' };
}

/** Mots d'un pas. */
export type RosaryStepWords = {
  /** Nom de la première prière du pas. */
  readonly title: PrayerTitle;
  /** Noms de celles qui la suivent dans le même pas ; vide d'ordinaire. */
  readonly following: readonly PrayerTitle[];
  /** « 3ᵉ mystère : La Nativité », ou « Troisième dizaine », sous le nom ; `null` avant et après les dizaines. */
  readonly place: string | null;
  /** « 4 sur 10 », au centre du chapelet. */
  readonly count: BeadCount | null;
  /** Seule phrase du lecteur d'écran à ce pas. Courte : elle revient soixante fois. */
  readonly spoken: string;
};

/**
 * Mots d'une prière.
 * @param series Série de mystères, ou `null` : un chapelet sans mystères (la Miséricorde).
 */
export function describeRosaryStep(
  step: PrayerStep,
  series: MysterySeries | null,
  voice: RosaryVoice,
): RosaryStepWords {
  const [first, ...others] = step.prayers;
  const title = nameRosaryPrayer(first, voice);
  const following = others.map((prayer) => nameRosaryPrayer(prayer, voice));
  const { decade, count } = step;
  // « puis » devant chacune : ces noms ont eux-mêmes des virgules.
  const spokenPrayers = [title, ...following].map((prayer) => prayer.title).join(', puis ');
  const spokenCount = count === null ? '' : `, ${count.rank} sur ${count.of}`;
  const spokenDecade = decade === null ? '' : `, ${lowerFirst(DECADE_NAMES[decade])}`;
  return {
    title,
    following,
    place: describePlace(decade, series),
    count,
    spoken: spokenPrayers + spokenCount + spokenDecade,
  };
}

function describePlace(decade: Decade | null, series: MysterySeries | null): string | null {
  if (decade === null) return null;
  if (series === null) return DECADE_NAMES[decade];
  // « 1er » : `AppText` en fait un exposant.
  return `${decade === 1 ? '1er' : `${decade}ᵉ`} mystère : ${nameMystery(series, decade)}`;
}

/** Phrase du lecteur d'écran devant la page d'un mystère. */
export const speakMystery = ({ decade }: MysteryStep, series: MysterySeries): string =>
  `${describeMystery(series, decade)} : ${nameMystery(series, decade)}`;
