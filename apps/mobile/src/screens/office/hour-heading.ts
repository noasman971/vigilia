/** Tête de la page d'une heure : son nom, son jour, l'office qu'elle dit. Pur. */
import type { CalendarData } from '@vigilia/content-schema';
import {
  formatCivilDate,
  type ComposedHour,
  type HourOffice,
  type LiturgicalColor,
} from '@vigilia/liturgy-engine';
import { describeOfficeColorLine, type ColorLine } from '../../liturgy/color-lines.ts';
import { describeColor, isVerifiedYear, readFileTitle, readOfficeTitle } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import type { HourAddress } from './hour-place.ts';

/** Office que l'heure dit. */
export type SaidOffice = {
  /** Titre latin de la base, ou `null` si elle n'en a pas. */
  readonly title: string | null;
  /** Le soir, une heure peut déjà être de l'office du lendemain : son jour, « 2026-12-25 » ; `null` sinon. */
  readonly nextDay: string | null;
  readonly colorLine: ColorLine | null;
};

export type HourHeading = HourAddress & {
  /** `null` : l'heure n'est pas encore composée, ou n'a pas pu l'être. */
  readonly office: SaidOffice | null;
  /** Couleur de la lampe ; noir : éteinte. */
  readonly lampColor: LiturgicalColor;
  readonly isVerifiedYear: boolean;
};

/** De quoi nommer l'office d'une heure. */
export type HeadingSources = { readonly engine: Pick<AppEngine, 'day'>; readonly data: CalendarData };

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

function describeOffice(sources: HeadingSources, date: string, office: ComposedHour['office']): SaidOffice {
  // Le Petit Office de la Vierge n'est d'aucun jour ; l'app ne le demande pas encore.
  if (office.kind !== 'day') return { title: null, nextDay: null, colorLine: null };
  const officeDay = formatCivilDate(office.officeDate);
  return {
    title: readSaidTitle(sources, office),
    nextDay: officeDay === date ? null : officeDay,
    colorLine: describeOfficeColorLine(describeColor(office.color)),
  };
}

/** Tête avant la composition : ce qui se sait sans le moteur. */
export const announceHour = ({ date, hour }: HourAddress): HourHeading => ({
  ...{ date, hour, office: null, lampColor: 'black' },
  isVerifiedYear: isVerifiedYear(Number(date.slice(0, 4))),
});

/** Tête d'une heure composée. */
export function describeHourHeading(
  sources: HeadingSources,
  address: HourAddress,
  { office }: Pick<ComposedHour, 'office'>,
): HourHeading {
  const said = describeOffice(sources, address.date, office);
  return { ...announceHour(address), office: said, lampColor: said.colorLine?.color ?? 'black' };
}
