/**
 * Couleur liturgique de l'office et de chaque messe (lot P14 ; ADR 0008, sections 3.5 et 6.5 ;
 * `docs/calendrier.md`, « Couleur liturgique ») : plages du temps, puis table des exceptions du
 * sanctoral, puis commun → genre → couleur (CR n. 117-132, à vérifier), et quatre points de décision
 * (`roseVestments`, `dayColorSource`, `sacredHeartColor`, `dedicationFeasts`).
 *
 * Écrite d'après le Code. Divinum Officium tire sa couleur du titre du gagnant (`Main` l. 26-58) ;
 * aucune de ses lignes n'est portée. L'option `do` de `dayColorSource` rend sa couleur, sans parties,
 * les jours où elle s'écarte de la lecture littérale (règle propre à DO).
 */
import type { FileId } from '@vigilia/content-schema';
import { confirmWithTrace, decideWithTrace } from '../calendar/calendar-decisions.ts';
import type { DayInDomain } from '../compute-day.ts';
import type { CivilDate } from '../dates/civil-date.ts';
import { matchesRule, type RuleLines } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { RuleId } from '../explanation/rule-catalogue.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import { COLOR_EXCEPTIONS, readCommuneGenre } from './color-exceptions.ts';

/** Couleurs liturgiques (CR n. 117 ; rose : n. 131). */
export const LITURGICAL_COLORS = ['white', 'red', 'green', 'violet', 'rose', 'black'] as const;

/** Couleur liturgique. */
export type LiturgicalColor = (typeof LITURGICAL_COLORS)[number];

/** Règle de la couleur (catalogue, `color.*`). */
export type ColorRuleId = Extract<RuleId, `color.${string}`>;

/** Parties qui ont leur couleur (option `office-and-mass` de `dayColorSource`). */
export const COLOR_PARTS = [
  'blessing-and-procession',
  'mass',
  'liturgical-action',
  'communion',
  'rites-before-mass',
  'exsultet',
  'baptismal-promises',
  'hours-before-mass',
  'hours-from-mass',
] as const;

/** Partie d'un office ou d'une messe. */
export type ColorPartId = (typeof COLOR_PARTS)[number];

/** Couleur d'une partie, et sa règle. */
export type ColorPart = {
  readonly part: ColorPartId;
  readonly color: LiturgicalColor;
  readonly ruleId: ColorRuleId;
};

/** Couleur d'un office ou d'une messe. */
export type ColorAssignment = {
  readonly color: LiturgicalColor;
  /** Couleur permise à sa place (rose, `roseVestments` : `violet-or-rose`), ou `null`. */
  readonly permittedColor: LiturgicalColor | null;
  readonly ruleId: ColorRuleId;
  /** Parties, dans l'ordre de la célébration ; vide si une seule couleur. */
  readonly parts: readonly ColorPart[];
};

/** Ce que lit la couleur d'un office ou d'une messe. */
export type ColorSubject = {
  /** `null` : l'office (Laudes) ; sinon le numéro de la messe. */
  readonly massNumber: number | null;
  /** Gagnant de l'office, ou formulaire de la messe. */
  readonly file: FileId | null;
  /** Commun (`C4a`, `Commune/C2b-1`, `Sancti/01-06`), ou `null`. */
  readonly commune: string | null;
  readonly rule: RuleLines;
  readonly date: CivilDate;
  /** Semaine du mois versée sur le temporal gagnant (`093-3`), ou `null`. */
  readonly monthWeek: string | null;
};

/** Choix avant les décisions : couleur fixe, ou point de décision à consulter. */
type ColorChoice =
  | { readonly kind: 'fixed'; readonly assignment: ColorAssignment }
  | { readonly kind: 'rose-sunday' }
  | { readonly kind: 'sacred-heart' }
  | { readonly kind: 'dedication' }
  | { readonly kind: 'day-source'; readonly titleColor: LiturgicalColor; readonly rubrics: ColorAssignment };

const assign = (
  color: LiturgicalColor,
  ruleId: ColorRuleId,
  parts: readonly ColorPart[] = [],
): ColorAssignment => ({ color, permittedColor: null, ruleId, parts });
const fixed = (color: LiturgicalColor, ruleId: ColorRuleId): ColorChoice => ({
  kind: 'fixed',
  assignment: assign(color, ruleId),
});
const part = (id: ColorPartId, color: LiturgicalColor, ruleId: ColorRuleId): ColorPart => ({
  part: id,
  color,
  ruleId,
});
const daySource = (titleColor: LiturgicalColor, rubrics: ColorAssignment): ColorChoice => ({
  kind: 'day-source',
  titleColor,
  rubrics,
});

const ROSE_SUNDAY: ColorChoice = { kind: 'rose-sunday' };
const LENT = fixed('violet', 'color.septuagesima-and-lent');
const LENT_OFFICE = assign('violet', 'color.septuagesima-and-lent');

/** Jour du temporal lu dans le nom du fichier (`Tempora/Quad6-4rm1` : `Quad`, 6, 4). */
type TemporalDay = { readonly season: string; readonly week: number; readonly day: number | null };

const TEMPORAL_PATTERN = /^Tempora\/(Adv|Nat|PentEpi|Epi|Quadp|Quad|Pasc|Pent)(\d+)(?:-(\d))?/u;
const SEPTEMBER_EMBER_DAY_PATTERN = /^093-[356]$/u;
const MASS_VARIANT_SUFFIX = /m\d$/u;

function readTemporalDay(file: FileId): TemporalDay | null {
  const match = TEMPORAL_PATTERN.exec(file);
  if (match === null) return null;
  return { season: match[1]!, week: Number(match[2]), day: match[3] === undefined ? null : Number(match[3]) };
}

const isDay = (day: TemporalDay, week: number, dayOfWeek: number) =>
  day.week === week && day.day === dayOfWeek;

/** Du 25 décembre au 13 janvier (n. 119a ; fin du temps de l'Épiphanie, n. 72b). */
function isChristmasSeason(date: CivilDate): boolean {
  return (date.month === 12 && date.day >= 25) || (date.month === 1 && date.day <= 13);
}

/** Vigile pascale sous `office-and-mass` (n. 119b, 122, 128b). */
const EASTER_VIGIL = assign('white', 'color.easter-vigil', [
  part('rites-before-mass', 'violet', 'color.septuagesima-and-lent'),
  part('exsultet', 'white', 'color.easter-vigil'),
  part('baptismal-promises', 'white', 'color.easter-vigil'),
  part('mass', 'white', 'color.paschaltide'),
]);

/** Semaine sainte, par jour : office (`false`) ou messe (`true`). */
const HOLY_WEEK: Readonly<Record<number, (isMass: boolean) => ColorChoice>> = {
  0: (isMass) =>
    isMass
      ? daySource(
          'violet',
          assign('violet', 'color.palm-sunday', [
            part('blessing-and-procession', 'red', 'color.palm-sunday'),
            part('mass', 'violet', 'color.septuagesima-and-lent'),
          ]),
        )
      : LENT,
  4: (isMass) => (isMass ? fixed('white', 'color.holy-thursday') : daySource('white', LENT_OFFICE)),
  5: (isMass) =>
    isMass
      ? daySource(
          'black',
          assign('black', 'color.good-friday', [
            part('liturgical-action', 'black', 'color.good-friday'),
            part('communion', 'violet', 'color.good-friday'),
          ]),
        )
      : daySource('black', LENT_OFFICE),
  6: (isMass) => (isMass ? daySource('violet', EASTER_VIGIL) : LENT),
};

function selectLentColor(day: TemporalDay, subject: ColorSubject): ColorChoice {
  if (isDay(day, 4, 0)) return ROSE_SUNDAY;
  const holyWeekDay = day.week === 6 && day.day !== null ? HOLY_WEEK[day.day] : undefined;
  return holyWeekDay === undefined ? LENT : holyWeekDay(subject.massNumber !== null);
}

/** Vigile de la Pentecôte sous `office-and-mass`, à l'office (n. 119b, 123). */
const PENTECOST_VIGIL_OFFICE = assign('white', 'color.pentecost-vigil-office', [
  part('hours-before-mass', 'white', 'color.paschaltide'),
  part('hours-from-mass', 'red', 'color.pentecost'),
]);

function selectPaschaltideColor(day: TemporalDay, subject: ColorSubject): ColorChoice {
  const isMass = subject.massNumber !== null;
  if (day.week === 5 && (day.day === 1 || day.day === 2)) {
    return isMass
      ? fixed('violet', 'color.rogation-mass')
      : daySource('violet', assign('white', 'color.paschaltide'));
  }
  if (isDay(day, 6, 6))
    return isMass ? fixed('red', 'color.pentecost') : daySource('red', PENTECOST_VIGIL_OFFICE);
  return day.week === 7 ? fixed('red', 'color.pentecost') : fixed('white', 'color.paschaltide');
}

function selectTimeAfterPentecostColor(day: TemporalDay, subject: ColorSubject): ColorChoice {
  if (isDay(day, 1, 0) || isDay(day, 1, 4)) return fixed('white', 'color.lords-feast');
  if (isDay(day, 2, 5)) return { kind: 'sacred-heart' };
  const isEmberDay = subject.monthWeek !== null && SEPTEMBER_EMBER_DAY_PATTERN.test(subject.monthWeek);
  return isEmberDay
    ? fixed('violet', 'color.september-ember-days')
    : fixed('green', 'color.time-after-pentecost');
}

/** Plages du temps, par temps (nom de la semaine de DO). */
const SEASON_RULES: Readonly<Record<string, (day: TemporalDay, subject: ColorSubject) => ColorChoice>> = {
  Adv: (day) => (isDay(day, 3, 0) ? ROSE_SUNDAY : fixed('violet', 'color.advent')),
  Nat: () => fixed('white', 'color.christmas-season'),
  Epi: (_, subject) =>
    isChristmasSeason(subject.date)
      ? fixed('white', 'color.christmas-season')
      : fixed('green', 'color.time-after-epiphany'),
  PentEpi: () => fixed('green', 'color.time-after-pentecost'),
  Quadp: () => LENT,
  Quad: selectLentColor,
  Pasc: selectPaschaltideColor,
  Pent: selectTimeAfterPentecostColor,
};

/** Sanctoral : exceptions, puis commun, puis temps de Noël ; `null` si aucune règle. */
function selectSanctoralColor(file: FileId, subject: ColorSubject): ColorChoice | null {
  const exception = COLOR_EXCEPTIONS[file.replace(MASS_VARIANT_SUFFIX, '')];
  if (exception !== undefined) return fixed(exception.color, exception.ruleId);
  const genre = readCommuneGenre(file.startsWith('Commune/') ? file : subject.commune);
  if (genre === 'dedication') return { kind: 'dedication' };
  if (genre !== null) return fixed(genre.color, genre.ruleId);
  return isChristmasSeason(subject.date) ? fixed('white', 'color.christmas-season') : null;
}

function selectColorChoice(subject: ColorSubject): ColorChoice | null {
  if (subject.file === null) return null;
  const temporal = readTemporalDay(subject.file);
  if (temporal !== null) return SEASON_RULES[temporal.season]!(temporal, subject);
  return selectSanctoralColor(subject.file, subject);
}

const COLOR_LABELS: Readonly<Record<LiturgicalColor, string>> = {
  white: 'blanc',
  red: 'rouge',
  green: 'vert',
  violet: 'violet',
  rose: 'rose',
  black: 'noir',
};

const PART_LABELS: Readonly<Record<ColorPartId, string>> = {
  'blessing-and-procession': 'bénédiction et procession des rameaux',
  mass: 'messe',
  'liturgical-action': 'action liturgique',
  communion: 'communion',
  'rites-before-mass': 'rites avant la messe',
  exsultet: 'Exsultet',
  'baptismal-promises': 'promesses du baptême',
  'hours-before-mass': 'heures avant la messe',
  'hours-from-mass': 'heures depuis la messe',
};

/**
 * Couleur en français, avec la couleur permise et les parties (« violet ou rose » ; « noir (action
 * liturgique : noir ; communion : violet) »). Sert aux issues des décisions et aux étapes.
 * @param assignment Couleur.
 */
export function describeColorAssignment(assignment: ColorAssignment): string {
  const { color, permittedColor, parts } = assignment;
  const base =
    permittedColor === null
      ? COLOR_LABELS[color]
      : `${COLOR_LABELS[color]} ou ${COLOR_LABELS[permittedColor]}`;
  if (parts.length === 0) return base;
  const described = parts.map((item) => `${PART_LABELS[item.part]} : ${COLOR_LABELS[item.color]}`);
  return `${base} (${described.join(' ; ')})`;
}

/**
 * Valeur comparable d'une couleur : la couleur (`violet`), ou `violet-or-rose` si une autre est permise.
 * @param assignment Couleur, ou `null`.
 */
export function formatVestmentColor(assignment: ColorAssignment | null): string | null {
  if (assignment === null) return null;
  const { color, permittedColor } = assignment;
  return permittedColor === null ? color : `${color}-or-${permittedColor}`;
}

/** Couleur décidée, et trace de la décision consultée. */
type ResolvedColor = { readonly assignment: ColorAssignment; readonly decision: AppliedDecision | null };

function decideRoseVestments(context: DecisionContext): ResolvedColor {
  const outcomes = {
    do: () => assign('rose', 'color.rose-sundays'),
    'violet-or-rose': (): ColorAssignment => ({
      ...assign('violet', 'color.rose-sundays'),
      permittedColor: 'rose',
    }),
  };
  const decided = decideWithTrace('roseVestments', outcomes, context, describeColorAssignment);
  return { assignment: decided.value, decision: decided.decision };
}

function confirmSacredHeart(context: DecisionContext): ResolvedColor {
  const white = assign('white', 'color.lords-feast');
  const decided = confirmWithTrace('sacredHeartColor', white, context, describeColorAssignment);
  return { assignment: decided.value, decision: decided.decision };
}

const LORDS_FEAST_PATTERN = /Festum Domini/iu;

/** Dédicace : fête du Seigneur (n. 120a), ou, non marquée sous `do`, couleur du titre de DO. */
function decideDedication(rule: RuleLines, context: DecisionContext): ResolvedColor {
  const isMarked = matchesRule(rule, LORDS_FEAST_PATTERN);
  const outcomes = { do: () => isMarked, 'all-dedications': () => true };
  const describe = (isLordsFeast: boolean) => (isLordsFeast ? 'fête du Seigneur' : 'autre fête');
  const decided = decideWithTrace('dedicationFeasts', outcomes, context, describe);
  const ruleId = decided.value ? 'color.lords-feast' : 'color.divinum-officium-title';
  return { assignment: assign('white', ruleId), decision: decided.decision };
}

function decideDayColorSource(
  choice: Extract<ColorChoice, { kind: 'day-source' }>,
  context: DecisionContext,
): ResolvedColor {
  const outcomes = {
    do: () => assign(choice.titleColor, 'color.divinum-officium-title'),
    'office-and-mass': () => choice.rubrics,
  };
  const decided = decideWithTrace('dayColorSource', outcomes, context, describeColorAssignment);
  return { assignment: decided.value, decision: decided.decision };
}

function resolveChoice(choice: ColorChoice, subject: ColorSubject, context: DecisionContext): ResolvedColor {
  switch (choice.kind) {
    case 'fixed':
      return { assignment: choice.assignment, decision: null };
    case 'rose-sunday':
      return decideRoseVestments(context);
    case 'sacred-heart':
      return confirmSacredHeart(context);
    case 'dedication':
      return decideDedication(subject.rule, context);
    case 'day-source':
      return decideDayColorSource(choice, context);
  }
}

/**
 * Couleur d'un office ou d'une messe, et son étape (règle `color.*`, avec la décision consultée).
 * @param subject Gagnant ou formulaire, commun, règle, date, semaine du mois.
 * @param context Réglages et carnet.
 * @returns La couleur, ou `null` si aucune règle ne s'applique (aucun cas au calendrier de 1960).
 */
export function computeColor(subject: ColorSubject, context: DecisionContext): ColorAssignment | null {
  const choice = selectColorChoice(subject);
  if (choice === null) return null;
  const { assignment, decision } = resolveChoice(choice, subject, context);
  const target = subject.massNumber === null ? 'l’office' : `la messe ${subject.massNumber}`;
  const parameters = { target, color: describeColorAssignment(assignment) };
  recordStep(context.recorder, assignment.ruleId, parameters, decision);
  return assignment;
}

/** Semaine du mois du temporal, si le fichier est ce temporal. */
function readTemporalMonthWeek(day: DayInDomain, file: FileId | null): string | null {
  const office = day.candidates.temporal.office;
  return office !== null && file !== null && office.file === file ? office.monthWeek : null;
}

/**
 * Couleur de l'office (gagnant de Laudes).
 * @param day Jour calculé dans le domaine de l'office.
 * @param context Réglages et carnet du jour.
 */
export function computeOfficeColor(day: DayInDomain, context: DecisionContext): ColorAssignment | null {
  const { precedence } = day;
  const subject: ColorSubject = {
    massNumber: null,
    file: precedence.winnerFile,
    commune: precedence.commune?.name ?? null,
    rule: precedence.rule,
    date: day.candidates.date,
    monthWeek: readTemporalMonthWeek(day, precedence.winnerFile),
  };
  return computeColor(subject, context);
}

/** Ce que la couleur lit d'une messe (`MassFormulary`). */
export type MassColorInput = {
  readonly massNumber: number;
  readonly file: FileId | null;
  readonly commune: FileId | null;
  readonly rule: RuleLines;
};

/**
 * Couleur d'une messe, d'après son formulaire.
 * @param day Jour calculé dans le domaine de la messe.
 * @param mass Numéro, formulaire, commun et règle de la messe.
 * @param context Réglages et carnet de cette messe.
 */
export function computeMassColor(
  day: DayInDomain,
  mass: MassColorInput,
  context: DecisionContext,
): ColorAssignment | null {
  const { massNumber, file, commune, rule } = mass;
  const monthWeek = readTemporalMonthWeek(day, file);
  return computeColor({ massNumber, file, commune, rule, date: day.candidates.date, monthWeek }, context);
}

/** Couleur d'une messe du jour. */
export type MassColor = { readonly massNumber: number; readonly color: ColorAssignment | null };

/**
 * Couleurs d'un jour (ADR 0008, section 3.5) : l'office et chaque messe, avec leurs parties. Sous
 * l'option `do` de `dayColorSource`, la couleur du jour de DO (ordo) est celle de l'office.
 */
export type ColorResult = { readonly office: ColorAssignment | null; readonly masses: readonly MassColor[] };

/**
 * Réunit les couleurs de l'office (`LiturgicalDay`) et des messes (`MassPlan`) d'un jour.
 * @param office Jour liturgique (ou sa couleur).
 * @param plan Plan de la messe (ou ses messes).
 */
export function collectDayColors(
  office: { readonly color: ColorAssignment | null },
  plan: { readonly masses: readonly MassColor[] },
): ColorResult {
  return {
    office: office.color,
    masses: plan.masses.map((mass) => ({ massNumber: mass.massNumber, color: mass.color })),
  };
}
