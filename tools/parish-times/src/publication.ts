/** Les deux formes de l'export : le fichier public du jour, et la liste de la bibliothèque de l'app. Pur. */
import type { ExportedChurch, ParishTimes } from './export-times.ts';
import type { TimeRule } from './types.ts';

/** Page, dernier jour où elle le disait, horaires ; puis jour de la correction et précision, s'il y en a. */
export type PublishedTimes = readonly [
  url: string,
  seen: string,
  rules: readonly TimeRule[],
  corrected?: string,
  note?: string,
];

/** Fichier public : ni nom ni adresse d'église, qui viennent d'un annuaire dont la licence reste à éclaircir. */
export type PublishedFile = {
  readonly version: 1;
  /** Jour. */
  readonly le: string;
  readonly e: Readonly<Record<string, PublishedTimes>>;
};

/** Texte `churches/paroisses` de la bibliothèque (`ParishDocument` de l'app). */
export type LibraryDocument = {
  readonly le: string;
  readonly z: readonly string[];
  readonly e: readonly (readonly [
    id: string,
    name: string,
    address: string,
    town: string,
    region: string,
    country: string,
    lat: number,
    lon: number,
    zone: number,
    times: PublishedTimes,
  ])[];
};

function shortenTimes({ sources, rules, corrected, note }: ExportedChurch): PublishedTimes {
  const [page] = sources;
  const times = [page?.url ?? '', page?.seen ?? '', rules] as const;
  if (corrected === undefined) return times;
  return note === undefined ? [...times, corrected] : [...times, corrected, note];
}

const readDay = ({ made }: ParishTimes): string => made.slice(0, 10);

export const writePublishedFile = (times: ParishTimes): PublishedFile => ({
  ...{ version: 1, le: readDay(times) },
  e: Object.fromEntries(times.churches.map((church) => [church.id, shortenTimes(church)])),
});

/** Ligne « edition » de la fiche `eglises-paroisses` : elle dit ce qu'il y a dans la liste. */
export function writeEdition({ le, e }: LibraryDocument): string {
  const count = (number: number) => String(number).replace(/\B(?=(?:\d{3})+$)/gu, ' ');
  const sure = e.filter(([, , , , , , , , , [, , rules]]) => rules.length > 0).length;
  const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(
    Date.parse(le),
  );
  return (
    `${count(e.length)} églises du monde, relevé du ${date} : ${count(sure)} avec un horaire lu, ` +
    `${count(e.length - sure)} avec la page qui l'annonce.`
  );
}

/** Cinq décimales : le mètre. */
const roundDegrees = (degrees: number): number => Math.round(degrees * 1e5) / 1e5;

/** Églises que l'app n'a pas déjà : celles dont l'annuaire ne connaît aucune confession. */
export function writeLibraryDocument(times: ParishTimes): LibraryDocument {
  const own = times.churches.filter(({ isWanted }) => isWanted);
  const zones = [...new Set(own.map(({ zone }) => zone))].sort();
  return {
    ...{ le: readDay(times), z: zones },
    e: own.map((church) => {
      const { id, name, address, town, region, country, lat, lon, zone } = church;
      const place = [roundDegrees(lat), roundDegrees(lon), zones.indexOf(zone)] as const;
      return [id, name, address, town, region, country, ...place, shortenTimes(church)] as const;
    }),
  };
}
