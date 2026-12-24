/**
 * Couleur du jour sur l'en-tête et le bandeau. Un petit script la pose avant le premier affichage : la page
 * n'apparaît jamais dans une autre couleur. Sans JavaScript, l'en-tête garde une teinte neutre.
 */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import type { CalendarDay } from './calendar-day.ts';

/** Couleurs, dans l'ordre de leur code (un chiffre par jour). */
const COLORS: readonly LiturgicalColor[] = ['violet', 'white', 'red', 'green', 'rose', 'black'];

/**
 * Script à écrire dans l'en-tête de chaque page. Il lit la date de l'appareil, ou le jour de l'adresse
 * (« #j2027-05-16 »). Il n'envoie rien et ne garde rien. Hors du calendrier, il ne pose aucune couleur.
 * @param days Jours du calendrier, qui se suivent sans trou.
 */
export function buildDayColorScript(days: readonly CalendarDay[]): string {
  const codes = days.map(({ color }) => COLORS.indexOf(color)).join('');
  const firstDay = Date.parse(days.at(0)?.date ?? '1970-01-01');
  return `(() => {
  const names = ${JSON.stringify(COLORS)};
  const codes = '${codes}';
  const read = (year, month, day) => names[codes[(Date.UTC(year, month - 1, day) - ${firstDay}) / 864e5]];
  const now = new Date();
  const asked = /^#j(\\d{4})-(\\d\\d)-(\\d\\d)$/.exec(location.hash);
  const color =
    (asked && read(asked[1], asked[2], asked[3])) || read(now.getFullYear(), now.getMonth() + 1, now.getDate());
  if (color) document.documentElement.dataset.day = color;
})();`;
}
