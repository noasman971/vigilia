/**
 * Chapelets de l'app : le même dessin et les mêmes grains, avec les prières de la base de contenu, et les textes que la
 * bibliothèque a. Pur ; aucun mot d'une prière n'est écrit ici.
 *
 * Deux documents se complètent. « rosary » donne les formes du Rosaire et de la Miséricorde, leurs prières, et le passage,
 * l'offrande, la méditation et la grâce de chaque mystère. « rosaries » donne le nom et le fruit des mystères, et d'autres
 * chapelets. Chacun peut manquer.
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
import { findCommonPrayer, writeRosaryText } from '../screens/rosary/rosary-prayers.ts';
import { DECADE_NAMES, MERCY_NAME, nameMystery } from '../screens/rosary/rosary-words.ts';
import type { BeadChain, CompanionMystery, CompanionRosary, Rosaries, RosaryBeadStep } from './texts.ts';

const BEADS = `xgpppgm${'p'.repeat(10)}${`g${'p'.repeat(10)}`.repeat(4)}`;
/** Grains entre la croix et la médaille. */
const PENDANT = 5;

const CLOSING = 'Pour finir';

const writeRank = (decade: Decade): string => `${decade === 1 ? '1ᵉʳ' : `${decade}ᵉ`} mystère`;

/** Le dessin compte la médaille avant le tour ; le chapelet du propriétaire la compte en dernier. */
function placeBead(bead: number): number {
  if (bead === MEDAL_BEAD) return PENDANT + 1;
  return bead <= FIRST_DECADE_BEAD ? bead : bead + 1;
}

type Voice = {
  readonly texts: RosaryTexts | null;
  readonly series: MysterySeries;
  readonly isMarian: boolean;
};

/** Prière d'un pas : la clé d'une prière connue, ou son texte même ; vide : l'app ne l'a pas. */
function sayPrayer(prayer: RosaryPrayer, decade: Decade | null, { texts, series }: Voice): string {
  const known = findCommonPrayer(prayer);
  if (known !== null) return known.id;
  if (texts === null) return '';
  if (prayer !== 'grace') return writeRosaryText(texts.prayers[prayer].paragraphs);
  return decade === null ? '' : (texts.mysteries[series][decade - 1]?.grace ?? '');
}

function nameStep({ prayer }: PrayerStep, texts: RosaryTexts | null): string {
  if (prayer === 'grace') return 'Grâces du mystère';
  const known = findCommonPrayer(prayer);
  if (known !== null) return known.title;
  return texts?.prayers[prayer].title ?? '';
}

/** Ce qui s'écrit à côté du nom de la prière : le mystère de la dizaine, la dizaine, ou la fin. */
function placeStep({ decade, moment }: PrayerStep, { series, isMarian }: Voice): string {
  if (decade === null) return moment === 'closing' ? CLOSING : '';
  return isMarian ? `${writeRank(decade)} : ${nameMystery(series, decade)}` : DECADE_NAMES[decade];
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
    const said = sayPrayer(step.prayer, step.decade, voice);
    return {
      ...{ title: nameStep(step, voice.texts), place: placeStep(step, voice) },
      prayers: said === '' ? [] : [said],
      ...{ count: step.count, bead: lastBead, mystery: null },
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
 * Chapelets sans ceux du document « rosaries ».
 * @param texts Document « rosary », s'il y est ; sinon, le latin seul et le nom des mystères.
 * @param form Forme du Rosaire quand ce document est là.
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

const findRosary = (rosaries: readonly CompanionRosary[], id: string): CompanionRosary | undefined =>
  rosaries.find((rosary) => rosary.id === id);

/** Le document écrit le fruit après le rang : « 1ᵉʳ mystère. Fruit : … ». */
const FRUIT = /Fruit\s*:\s*(\S.*)$/u;

/** Nom et fruit d'un mystère, lus à sa page dans le Rosaire du document « rosaries » ; vides s'il ne les donne pas. */
function readPageWords(rosary: CompanionRosary | undefined, series: MysterySeries, decade: Decade) {
  const page = rosary?.series[series]?.steps.find(({ mystery }) => mystery === decade - 1);
  return { name: page?.title ?? '', fruit: page?.place.match(FRUIT)?.[1] ?? '' };
}

/** Un mystère des deux documents : le nom et le fruit de l'un, le passage et la méditation de l'autre ; rien ne se perd. */
function joinMystery(
  library: Partial<Rosaries>,
  common: Rosaries,
  series: MysterySeries,
  decade: Decade,
): CompanionMystery {
  const page = readPageWords(findRosary(library.rosaries ?? [], MARIAN), series, decade);
  const told = library.mysteries?.[series]?.[decade - 1];
  const kept = common.mysteries[series]?.[decade - 1] ?? readMystery(null, series, decade);
  const { passage, reference } = kept.passage.length > 0 ? kept : (told ?? kept);
  const { paragraphs } = kept.paragraphs.length > 0 ? kept : (told ?? kept);
  return {
    name: page.name || told?.name || kept.name,
    fruit: told?.fruit || page.fruit,
    ...{ passage, reference, paragraphs },
  };
}

/** Les mêmes pas, sous le nom de ces mystères. Le fruit n'est plus que dans le mystère : la page le montre à part. */
function nameMysteries({ beads, steps }: BeadChain, mysteries: readonly CompanionMystery[]): BeadChain {
  let decade: Decade | null = null;
  const nameOf = (rank: Decade) => mysteries[rank - 1]?.name ?? '';
  return {
    beads,
    steps: steps.map((step) => {
      if (step.mystery !== null) {
        decade = DECADES[step.mystery] ?? 1;
        return { ...step, title: nameOf(decade), place: writeRank(decade) };
      }
      if (decade === null || !step.place.includes(' : ')) return step;
      return { ...step, place: `${writeRank(decade)} : ${nameOf(decade)}` };
    }),
  };
}

/** Le Rosaire, ses quatre séries sous le nom de leurs mystères. Le document « rosaries » n'a pas les mystères lumineux. */
function nameRosary(rosary: CompanionRosary, mysteries: Rosaries['mysteries']): CompanionRosary {
  const { series } = rosary;
  return {
    ...rosary,
    series: forEachSeries((key) => nameMysteries(series[key] ?? series.joyful, mysteries[key] ?? [])),
  };
}

/**
 * Chapelets des deux documents. Les formes et les prières de « rosary » font foi quand il est là ; sinon, celles de
 * « rosaries » ; sans aucun des deux, le latin. Les autres chapelets de « rosaries » restent toujours.
 * @param library Document « rosaries », ou ce qu'il en reste ; `null` : absent.
 * @param common Ce que donne `readPublicRosaries`.
 */
export function completeRosaries(library: Partial<Rosaries> | null, common: Rosaries): Rosaries {
  if (library === null) return common;
  const told = library.rosaries ?? [];
  // Seul le document « rosary » donne une Miséricorde aux chapelets de l'app.
  const hasOwnForms = findRosary(common.rosaries, MERCY) !== undefined;
  const [first, then] = hasOwnForms ? [common.rosaries, told] : [told, common.rosaries];
  const mysteries = forEachSeries((series) =>
    DECADES.map((decade) => joinMystery(library, common, series, decade)),
  );
  const rosaries = [...first, ...then.filter(({ id }) => findRosary(first, id) === undefined)];
  return {
    mysteries,
    rosaries: rosaries.map((rosary) => (rosary.id === MARIAN ? nameRosary(rosary, mysteries) : rosary)),
  };
}
