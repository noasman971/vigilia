/** Tête de la page d'une heure : son nom, son jour, l'office qu'elle dit. Pur. */
import type { CalendarData } from '@vigilia/content-schema';
import { formatCivilDate, type ComposedHour, type LiturgicalColor } from '@vigilia/liturgy-engine';
import { describeOfficeColorLine, type ColorLine } from '../../liturgy/color-lines.ts';
import { describeColor, isVerifiedYear, readFileTitle } from '../../liturgy/day-view.ts';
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

function describeOffice(data: CalendarData, date: string, office: ComposedHour['office']): SaidOffice {
  // Le Petit Office de la Vierge n'est d'aucun jour ; l'app ne le demande pas encore.
  if (office.kind !== 'day') return { title: null, nextDay: null, colorLine: null };
  const officeDay = formatCivilDate(office.officeDate);
  return {
    // Pas `office.title` : le rang ancien (« Duplex I classis ») y suit le titre.
    title: readFileTitle(data, 'horas', office.file, office.officeDate),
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
  data: CalendarData,
  address: HourAddress,
  { office }: Pick<ComposedHour, 'office'>,
): HourHeading {
  const said = describeOffice(data, address.date, office);
  return { ...announceHour(address), office: said, lampColor: said.colorLine?.color ?? 'black' };
}
