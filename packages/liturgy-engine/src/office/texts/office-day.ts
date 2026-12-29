// Jour d'une heure, tel que ses textes le lisent, d'après Divinum Officium : SetupString.pl (`%subjects`
// l. 18-39) et horas/horascommon.pl (`extract_common`, commun pascal, l. 1596-1611 ; `$dayname`, l. 518 et
// 649) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Ce que les textes d'une heure lisent du jour (phase 5, lot L4 ; ADR 0010, section 4.3 ; `docs/office.md`,
 * section 6.1) : les sujets de leurs conditions, et de quoi ouvrir les fichiers de l'office.
 *
 * À une heure, trois jours se mêlent : la férie et la date sont celles du jour **civil** ; la semaine, le
 * gagnant et la semaine du mois sont ceux de l'**office**, donc du lendemain aux premières Vêpres ; et les
 * conditions « ad Vespera » ou « tempore … » changent dès le soir (`TextMoment`).
 */
import type { FileId, TextLookup } from '@vigilia/content-schema';
import { computeOfficeMonthWeek } from '../../calendar/office-string.ts';
import type { ConditionContext } from '../../conditions.ts';
import {
  convertDayOfYearToDate,
  computeDayOfYear,
  countDaysInYear,
  isLeapYear,
  type CivilDate,
  type DayOfWeek,
} from '../../dates/civil-date.ts';
import type { MonthWeekReading } from '../../dates/month-week.ts';
import type { CommuneReference } from '../../precedence/precedence.ts';
import { computeDayNameForCondition, computeTempusId } from '../../text/text-conditions.ts';
import type { HourOffice, LittleOffice, OfficeHour, OfficeSide } from '../office-types.ts';

/** Nom de chaque heure dans Divinum Officium (`$hora`) : sujet `ad`, et fin de nom de bien des sections. */
export const DIVINUM_OFFICIUM_HOURS: Readonly<Record<OfficeHour, string>> = {
  matins: 'Matutinum',
  lauds: 'Laudes',
  prime: 'Prima',
  terce: 'Tertia',
  sext: 'Sexta',
  none: 'Nona',
  vespers: 'Vespera',
  compline: 'Completorium',
};

/** Office commémoré (`$commemoratio`) : `%commemoratio` se lit même quand aucune mémoire ne se dit. */
export type CommemoratedOffice = {
  readonly file: FileId;
  /** Côté de ses Vêpres (`$tvesp` pour le temporal) : `1`, office du lendemain. */
  readonly side: OfficeSide;
};

/** Commun de l'office, son fichier trouvé (`$communetype`, `$commune`). */
export type OfficeCommune = {
  /** « ex » ou « vide ». */
  readonly type: string;
  /** Fichier lu, forme pascale comprise (`Commune/C2p`). Voir `resolveCommuneFile`. */
  readonly file: FileId;
};

/** Jour d'une heure, tel que ses textes le lisent. */
export type OfficeTextDay = {
  /** Jour civil. */
  readonly date: CivilDate;
  /** Férie du jour civil. */
  readonly dayOfWeek: DayOfWeek;
  readonly hour: OfficeHour;
  readonly side: OfficeSide;
  /** Semaine de l'office (`$dayname[0]`). */
  readonly week: string;
  /** Semaine du mois de l'office (`$monthday`), ou `null`. Elle ne sert qu'aux conditions. */
  readonly monthWeek: string | null;
  /** Semaines omises en octobre et en novembre : de là vient la semaine dont chaque fichier reçoit les sections. */
  readonly monthWeekReading?: MonthWeekReading | undefined;
  /** Fichier de l'office (`$winner`). */
  readonly file: FileId;
  /**
   * `$dayname[1]` **entier** : titre et rang ancien (« In Epiphania Domini Duplex I classis »), puis, s'il y a un
   * commun, la ligne qui le nomme (« vide Commune Doctorum Pontificium … »). Des conditions et `selectSeasonName` y
   * cherchent « Duplex », « Dominica », « Vigilia », « Doctor ».
   */
  readonly title: string;
  /** Règle de l'office (`$winner{Rule}`). */
  readonly rule: string;
  readonly commune: OfficeCommune | null;
  readonly commemorated: CommemoratedOffice | null;
  /**
   * Texte affiché de la mémoire (`$dayname[2]`), ou chaîne vide. Il peut rester sans office commémoré : à toute
   * autre heure que Laudes, « Commemoratio ad Laudes tantum : … ».
   */
  readonly commemorationTitle: string;
  /** Fichier de l'Écriture courante (`$scriptura`), ou `null`. */
  readonly scriptureFile: FileId | null;
  /** Office votif (`$votive`) : `Hodie`, l'office du jour ; `C12`, le Petit Office. */
  readonly votive: 'Hodie' | 'C12';
};

/**
 * Vrai au Petit Office (`$votive` : « C12 ») : ses textes ne suivent pas toutes les règles de l'office du jour.
 * @param day Jour de l'heure (`texts.day`).
 */
export function isLittleOffice({ votive }: Pick<OfficeTextDay, 'votive'>): boolean {
  return votive === 'C12';
}

/** Titres et office commémoré, que les textes lisent. Un `HourOffice` les donne ; un `LittleOffice` n'en a pas. */
export type OfficeTextDetails = Pick<OfficeTextDay, 'title' | 'commemorated' | 'commemorationTitle'>;

/**
 * Vrai à Vêpres et à Complies (`$vesp_or_comp`, `SS` l. 169 et 224).
 * @param hour Heure.
 */
export function isEveningHour(hour: OfficeHour): boolean {
  return hour === 'vespers' || hour === 'compline';
}

/**
 * Semaine du mois du lendemain (`monthday(…, $tomorrow)`, `Date` l. 192-250), que lit `officestring` pour
 * l'office des premières Vêpres. DO ajoute 1 au jour de l'année sans changer d'année ni de mois ; le
 * résultat est celui du lendemain, 31 décembre compris (l'Avent a fermé les semaines du mois).
 * @param date Jour civil.
 * @param reading Lecture des semaines omises en octobre et en novembre ; absente : celle de DO.
 */
export function computeNextDayMonthWeek(date: CivilDate, reading?: MonthWeekReading): string | null {
  const dayOfYear = computeDayOfYear(date);
  if (dayOfYear === countDaysInYear(date.year)) return null;
  return computeOfficeMonthWeek(convertDayOfYearToDate(date.year, dayOfYear + 1), reading);
}

/**
 * Fichier du commun (`extract_common`, `hc` l. 1596-1628). Un vrai commun (`C2a`) est dans `Commune/` ; au
 * temps pascal, sa forme `p` si elle existe. Un autre office (`Sancti/01-06`, `Tempora/…`) est lu tel quel.
 * @param reference Commun de la ligne de [Rank] (`readCommuneReference`).
 * @param isPaschaltide Temps pascal (semaine `Pasc…`).
 * @param texts Existence d'un fichier.
 */
export function resolveCommuneFile(
  reference: CommuneReference,
  isPaschaltide: boolean,
  texts: Pick<TextLookup, 'hasFile'>,
): OfficeCommune {
  const { type, name } = reference;
  if (!/^(?:[a-z\s]*\/)?C\d/i.test(name)) return { type, file: name };
  const file = /^Commune\//.test(name) ? name : `Commune/${name}`;
  const paschalFile = `${file}p`;
  return { type, file: isPaschaltide && texts.hasFile('horas', paschalFile) ? paschalFile : file };
}

/**
 * Jour d'une heure calculée. Le Petit Office lit ses textes sous `C12` : DO met l'Écriture courante à la place
 * de la mémoire (`hc` l. 1896-1898), et n'a pas de semaine du mois propre.
 * @param office Office de l'heure.
 * @param details Titres et office commémoré : l'office lui-même (`HourOffice`), ou ce que lit le Petit Office. Seuls ces
 *   trois champs y sont pris. Le titre d'un `HourOffice` n'a pas la ligne du commun : ceux qui la cherchent (« Doctor »,
 *   « Vigilia ») y trouvent les mêmes mots (lot L6).
 * @param texts Existence d'un fichier (commun pascal).
 */
export function describeOfficeTextDay(
  office: HourOffice | LittleOffice,
  details: OfficeTextDetails,
  texts: Pick<TextLookup, 'hasFile'>,
): OfficeTextDay {
  const { date, dayOfWeek, hour, side, week, file, commune } = office;
  const { title, commemorated, commemorationTitle } = details;
  const isPaschaltide = /Pasc/.test(week);
  return {
    date,
    dayOfWeek,
    hour,
    side,
    week,
    file,
    monthWeek: office.kind === 'day' ? office.monthWeek : computeOfficeMonthWeek(date),
    monthWeekReading: office.kind === 'day' ? office.monthWeekReading : undefined,
    rule: office.ruleLines.office.text,
    commune: commune === null ? null : resolveCommuneFile(commune, isPaschaltide, texts),
    scriptureFile: office.kind === 'day' ? office.scriptureFile : null,
    votive: office.kind === 'day' ? 'Hodie' : 'C12',
    title,
    commemorated,
    commemorationTitle,
  };
}

/**
 * Contexte des conditions d'un texte de l'office (`%subjects`, `SS` l. 18-39) : l'heure pour `ad`, la férie
 * civile, `tempore` et `die` jugés avec l'heure. `dioecesis` est vide (calendrier général).
 * @param day Jour de l'heure.
 */
export function createOfficeConditionContext(day: OfficeTextDay): ConditionContext {
  const isEvening = isEveningHour(day.hour);
  const { date, dayOfWeek, week, monthWeek } = day;
  const named = {
    date,
    dayOfWeek,
    week,
    winnerFile: day.file,
    winnerTitle: day.title,
    winnerRule: day.rule,
    retainedCommemoration: day.commemorated?.file ?? null,
    commemorationTitle: day.commemorationTitle,
  };
  return {
    subjects: {
      tempore: computeTempusId(week, date, dayOfWeek, { isEvening, monthWeek }),
      missa: '',
      die: computeDayNameForCondition(named, isEvening),
      feria: String(dayOfWeek + 1),
      commune: day.commune?.file ?? '',
      votiva: day.votive,
      officio: day.title,
      ad: DIVINUM_OFFICIUM_HOURS[day.hour],
      mense: String(date.month),
      anno: isLeapYear(date.year) ? 'bissextili' : 'communi',
      dioecesis: '',
    },
  };
}
