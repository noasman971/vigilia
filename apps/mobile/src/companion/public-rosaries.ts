/**
 * Chapelets quand la bibliothèque n'a pas ceux de la maquette : le même dessin et les mêmes grains, avec les prières de la
 * base de contenu, et les documents du chapelet s'ils sont là. Donne aussi les mystères lumineux au Rosaire de la
 * bibliothèque, qui ne les a pas. Pur ; aucun mot d'une prière n'est écrit ici.
 */
import {
  MARIAN,
  MERCY,
  ROSARY_FORMS,
  type RosaryForm,
  type RosaryPrayer,
} from '../devotions/rosary-forms.ts';
import {
  DECADES,
  FIRST_DECADE_BEAD,
  listRosarySteps,
  MEDAL_BEAD,
  MYSTERY_SERIES,
  type Decade,
  type MysterySeries,
  type PrayerStep,
} from '../devotions/rosary-steps.ts';
import type { RosaryTexts } from '../library/library-types.ts';
import { MERCY_NAME, nameMystery } from '../screens/rosary/rosary-words.ts';
import type { BeadChain, CompanionMystery, CompanionRosary, Rosaries, RosaryBeadStep } from './texts.ts';

const BEADS = `xgpppgm${'p'.repeat(10)}${`g${'p'.repeat(10)}`.repeat(4)}`;
/** Grains entre la croix et la médaille. */
const PENDANT = 5;

/** Prières que la base de contenu a : leur clé dans `Devotions`, et le nom du pas. */
const COMMON_PRAYERS: Partial<Readonly<Record<RosaryPrayer, readonly [id: string, title: string]>>> = {
  'sign-of-the-cross': ['croix', 'Au nom du Père'],
  credo: ['credo', 'Je crois en Dieu'],
  pater: ['pater', 'Notre Père'],
  ave: ['ave', 'Je vous salue, Marie'],
  'gloria-patri': ['gloria', 'Gloire au Père'],
  'salve-regina': ['salve', 'Salve Regina'],
};
const LAST_STEP = 'Pour finir';

const writeRank = (decade: Decade): string => `${decade === 1 ? '1ᵉʳ' : `${decade}ᵉ`} mystère`;
const writePlace = (series: MysterySeries, decade: Decade): string =>
  `${writeRank(decade)} : ${nameMystery(series, decade)}`;

/** Le dessin compte la médaille avant le tour ; le chapelet du propriétaire la compte en dernier. */
function placeBead(bead: number): number {
  if (bead === MEDAL_BEAD) return PENDANT + 1;
  return bead <= FIRST_DECADE_BEAD ? bead : bead + 1;
}

const writeText = (paragraphs: RosaryTexts['prayers']['credo']['paragraphs']): string =>
  paragraphs.map((runs) => runs.map(({ text }) => text).join('')).join('\n');

type Voice = {
  readonly texts: RosaryTexts | null;
  readonly series: MysterySeries;
  readonly isMarian: boolean;
};

/** Une prière d'un pas : la clé d'une prière connue, ou son texte même. */
function sayPrayer(prayer: RosaryPrayer, decade: Decade | null, { texts, series }: Voice): string {
  const known = COMMON_PRAYERS[prayer];
  if (known !== undefined) return known[0];
  if (prayer === 'salve-regina') return '';
  if (prayer !== 'grace') return texts === null ? '' : writeText(texts.prayers[prayer].paragraphs);
  return decade === null ? '' : (texts?.mysteries[series][decade - 1]?.grace ?? '');
}

function nameStep({ prayers: [first], moment }: PrayerStep, texts: RosaryTexts | null): string {
  if (first === 'grace') return 'Grâces du mystère';
  if (moment === 'closing' && first === 'salve-regina') return LAST_STEP;
  const known = COMMON_PRAYERS[first];
  if (known !== undefined || first === 'salve-regina') return known?.[1] ?? '';
  return texts?.prayers[first].title ?? '';
}

function buildChain(form: RosaryForm, voice: Voice): BeadChain {
  let lastBead = 0;
  const steps = listRosarySteps(form).map((step): RosaryBeadStep => {
    if (step.kind === 'mystery') {
      const { decade } = step;
      return {
        ...{ title: nameMystery(voice.series, decade), place: writeRank(decade), prayers: [] },
        ...{ count: null, bead: lastBead, mystery: decade - 1 },
      };
    }
    lastBead = placeBead(step.bead);
    const { decade, prayers, count } = step;
    return {
      title: nameStep(step, voice.texts),
      place: decade === null || !voice.isMarian ? '' : writePlace(voice.series, decade),
      prayers: prayers.map((prayer) => sayPrayer(prayer, decade, voice)).filter((said) => said !== ''),
      ...{ count, bead: lastBead, mystery: null },
    };
  });
  return { beads: BEADS, steps };
}

function readMystery(texts: RosaryTexts | null, series: MysterySeries, decade: Decade): CompanionMystery {
  const name = nameMystery(series, decade);
  const text = texts?.mysteries[series][decade - 1];
  if (text === undefined) return { name, fruit: '', passage: [], reference: '', paragraphs: [] };
  const { passage, reference, offering, meditation } = text;
  return {
    ...{ name, fruit: '', passage, reference },
    paragraphs: [offering, ...meditation].filter((paragraph) => paragraph !== ''),
  };
}

const forEachSeries = <T>(write: (series: MysterySeries) => T) =>
  Object.fromEntries(MYSTERY_SERIES.map((series) => [series, write(series)])) as Readonly<
    Record<MysterySeries, T>
  >;

/**
 * Chapelets sans ceux de la bibliothèque.
 * @param texts Documents du chapelet, s'ils y sont ; sinon, le latin seul et le nom des mystères.
 * @param form Forme du Rosaire quand ces documents sont là.
 */
export function readPublicRosaries(texts: RosaryTexts | null, form: 'simple' | 'full'): Rosaries {
  const marian = ROSARY_FORMS[texts === null ? 'latin' : form];
  const rosary: CompanionRosary = {
    ...{ id: MARIAN, title: 'Le chapelet', detail: 'Cinq dizaines, avec les mystères du jour' },
    pendant: PENDANT,
    series: forEachSeries((series) => buildChain(marian, { texts, series, isMarian: true })),
  };
  const mercy: CompanionRosary = {
    ...{ id: MERCY, title: MERCY_NAME, detail: 'Cinq dizaines', pendant: PENDANT },
    series: { joyful: buildChain(ROSARY_FORMS.mercy, { texts, series: 'joyful', isMarian: false }) },
  };
  return {
    mysteries: forEachSeries((series) => DECADES.map((decade) => readMystery(texts, series, decade))),
    rosaries: texts === null ? [rosary] : [rosary, mercy],
  };
}

/** Les mêmes pas, sous le nom des mystères lumineux. */
function renameMysteries({ beads, steps }: BeadChain): BeadChain {
  let decade: Decade | null = null;
  return {
    beads,
    steps: steps.map((step) => {
      if (step.mystery !== null) {
        decade = DECADES[step.mystery] ?? 1;
        return { ...step, title: nameMystery('luminous', decade), place: writeRank(decade) };
      }
      return decade === null || step.place === '' ? step : { ...step, place: writePlace('luminous', decade) };
    }),
  };
}

/** Chapelets de la bibliothèque, avec les mystères lumineux qu'elle n'a pas ; sans elle, les chapelets publics. */
export function completeRosaries(library: Partial<Rosaries> | null, common: Rosaries): Rosaries {
  if (library === null) return common;
  return {
    mysteries: { ...common.mysteries, ...library.mysteries },
    rosaries: (library.rosaries ?? common.rosaries).map((rosary) =>
      rosary.id !== MARIAN || rosary.series.luminous !== undefined
        ? rosary
        : { ...rosary, series: { ...rosary.series, luminous: renameMysteries(rosary.series.joyful) } },
    ),
  };
}
