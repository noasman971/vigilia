/**
 * Ligne « edition » des fiches des relevés, écrite d'après les données mêmes : une fiche ne peut plus annoncer d'autres
 * nombres, ou un autre jour, que le dossier qu'elle décrit. Pur.
 */
import { hasTimes, type ConfessioExtract } from './confessio-extract.ts';
import type { TraditionalDocument } from './traditional-extract.ts';

const DAY_MS = 86_400_000;
/** Une date a trois nombres : jours depuis le relevé, début, fin. */
const DATE_NUMBERS = 3;

/** « 28 décembre 2026 ». */
export const writeDate = (instant: number): string =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(instant);
/** « 36 783 », avec une espace ordinaire. */
const writeCount = (count: number): string => String(count).replace(/\B(?=(?:\d{3})+$)/gu, ' ');

export function writeConfessioEdition({ churches, quiet }: ConfessioExtract): string {
  const { le, e } = churches;
  const timed = e.filter(hasTimes).length;
  const all = e.length + quiet.tiles.reduce((count, tile) => count + tile.e.length, 0);
  const days = e.flatMap((church) => church[9].filter((_, rank) => rank % DATE_NUMBERS === 0));
  const last = days.reduce((latest, day) => Math.max(latest, day), 0);
  return (
    `${writeCount(all)} églises de France, relevé du ${writeDate(Date.parse(le))} : ${writeCount(timed)} ont un horaire, ` +
    `${writeCount(all - timed)} n'en ont pas ; créneaux jusqu'au ${writeDate(Date.parse(le) + last * DAY_MS)}.`
  );
}

/** @param asked Pays demandés à OpenStreetMap. */
export function writeMapEdition({ le, e, f }: TraditionalDocument, asked: number): string {
  const countries = new Set(e.map((church) => church[4])).size;
  return (
    `${writeCount(e.length)} lieux dans ${countries} pays, sur ${asked} demandés ; ${writeCount(f.length)} points de lieux ` +
    `écartés ; relevé du ${writeDate(Date.parse(le))}.`
  );
}

/** Une fiche tient sa ligne « edition » en un morceau : la remplacer seule garde la mise en forme du reste. */
const EDITION_LINE = /^( {2}"edition": )".*"(,?)$/mu;

/** @throws Si la fiche n'a pas de ligne « edition » : les données et elle ne peuvent plus dire la même chose. */
export function replaceEdition(sheet: string, edition: string): string {
  if (!EDITION_LINE.test(sheet)) throw new Error('Fiche sans ligne « edition ».');
  return sheet.replace(
    EDITION_LINE,
    (_, start: string, end: string) => `${start}${JSON.stringify(edition)}${end}`,
  );
}
