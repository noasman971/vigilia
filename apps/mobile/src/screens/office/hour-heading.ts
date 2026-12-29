/** Tête de la page d'une heure : son nom, son jour, l'office qu'elle dit. Pur. */
import type { CalendarData } from '@vigilia/content-schema';
import {
  FIRST_SUPPORTED_YEAR,
  formatCivilDate,
  type ComposedHour,
  type HourOffice,
  type LiturgicalColor,
} from '@vigilia/liturgy-engine';
import { describeOfficeColorLine, type ColorLine } from '../../liturgy/color-lines.ts';
import {
  addDays,
  describeColor,
  isVerifiedYear,
  readFileTitle,
  readOfficeTitle,
} from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import type { HourAddress } from './hour-place.ts';

/** Vêpres d'un office qui en a deux : celles de la veille au soir, celles de son jour. */
export type VespersRank = 'first' | 'second';

/** Office que l'heure dit. */
export type SaidOffice = {
  /** Titre latin de la base, ou `null` si elle n'en a pas. */
  readonly title: string | null;
  /** Le soir, une heure peut déjà être de l'office du lendemain : son jour, « 2026-12-25 » ; `null` sinon. */
  readonly nextDay: string | null;
  /** `null` : une autre heure, ou des Vêpres dont la veille au soir n'a rien dit, pas même une mémoire. */
  readonly vespers: VespersRank | null;
  readonly colorLine: ColorLine | null;
};

export type HourHeading = HourAddress & {
  /** `null` : l'heure n'est pas encore composée, ou n'a pas pu l'être ; ou elle est du Petit Office, qui n'est d'aucun jour. */
  readonly office: SaidOffice | null;
  /** Couleur de la lampe ; noir : éteinte. */
  readonly lampColor: LiturgicalColor;
  readonly isVerifiedYear: boolean;
};

/** De quoi nommer l'office d'une heure. */
export type HeadingSources = {
  readonly engine: Pick<AppEngine, 'day' | 'hourOffice'>;
  readonly data: CalendarData;
};

/**
 * Titre de l'office dit : celui qu'Aujourd'hui montre à son jour. Pas `office.title` : le rang ancien (« Duplex I
 * classis ») y suit le titre.
 *
 * Un soir peut dire un office que le jour ne dit pas à Laudes : le samedi 23 décembre, l'heure est du IVe dimanche de
 * l'Avent, et le 24 est la vigile de Noël. Le titre est alors celui de son fichier, jamais celui d'un autre office.
 */
function readSaidTitle({ engine, data }: HeadingSources, { file, officeDate }: HourOffice): string | null {
  const day = engine.day(formatCivilDate(officeDate));
  if (day.office.precedence.winnerFile !== file) return readFileTitle(data, 'horas', file, officeDate);
  const title = readOfficeTitle(day);
  return title === '' ? null : title;
}

/**
 * Premières ou secondes Vêpres, d'après le moteur seul. Celles du jour sont « secondes » si l'office a eu ses premières la
 * veille au soir : dites, ou rappelées par une mémoire quand un autre office les empêchait (un dimanche après S. Marc). Sinon
 * la tête ne dit rien, même d'un dimanche : ses premières n'ont eu aucune place (Pâques, le lendemain d'une fête du Seigneur).
 */
function rankVespers(
  { engine }: HeadingSources,
  { date, hour }: HourAddress,
  { side, file }: HourOffice,
): VespersRank | null {
  if (hour !== 'vespers') return null;
  if (side === 1) return 'first';
  // Le premier jour que le moteur connaît n'a pas de veille.
  if (date === `${FIRST_SUPPORTED_YEAR}-01-01`) return null;
  const eve = engine.hourOffice(addDays(date, -1), 'vespers');
  const evening = [eve, ...eve.commemorations];
  return evening.some((said) => said.side === 1 && said.file === file) ? 'second' : null;
}

function describeOffice(sources: HeadingSources, address: HourAddress, office: HourOffice): SaidOffice {
  const officeDay = formatCivilDate(office.officeDate);
  return {
    title: readSaidTitle(sources, office),
    nextDay: officeDay === address.date ? null : officeDay,
    vespers: rankVespers(sources, address, office),
    colorLine: describeOfficeColorLine(describeColor(office.color)),
  };
}

/** Tête avant la composition : ce qui se sait sans le moteur. */
export const announceHour = ({ date, hour, book }: HourAddress): HourHeading => ({
  ...{ date, hour, book, office: null, lampColor: 'black' },
  isVerifiedYear: isVerifiedYear(Number(date.slice(0, 4))),
});

/** Tête d'une heure composée. Le Petit Office n'a ni titre du jour, ni couleur, ni mémoire : son nom suffit. */
export function describeHourHeading(
  sources: HeadingSources,
  address: HourAddress,
  { office }: Pick<ComposedHour, 'office'>,
): HourHeading {
  if (office.kind === 'little-office') return announceHour(address);
  const said = describeOffice(sources, address, office);
  return { ...announceHour(address), office: said, lampColor: said.colorLine?.color ?? 'black' };
}
