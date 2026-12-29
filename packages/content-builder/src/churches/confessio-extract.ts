/**
 * Des lignes de Confessio à ce que lit l'app : les églises qui ont un horaire, toutes les autres, et les communes où elles
 * sont. Pur : rien n'est changé à ce que Confessio dit, sauf les dates passées, qui n'entrent pas.
 */
import type { ConfessioChurch, ConfessioRows, ConfessioScheduling } from './confessio-rows.ts';
import { splitQuietChurches, type QuietTiles } from './quiet-tiles.ts';
import { isListed, readCommunity } from './traditional-places.ts';

const DAY_MS = 86_400_000;
const DAY_MINUTES = 1440;
/** Un mètre près : assez pour une église. */
const DECIMALS = 5;

export type ExtractedChurch = readonly [
  name: string,
  address: string,
  postcode: string,
  town: string,
  lat: number,
  lon: number,
  url: string,
  id: string,
  sentences: readonly number[],
  /** Par trois : jours depuis `le`, début, fin (0 : inconnue), en minutes. */
  dates: readonly number[],
  /** Rang de son site dans `s` : une mise à jour remplace tout un site. */
  site: number,
];

export type ConfessioExtract = {
  readonly churches: {
    readonly le: string;
    readonly depuis: string;
    readonly x: readonly string[];
    readonly s: readonly string[];
    /**
     * Celles qui ont un horaire ; et, même sans horaire, celles dont le nom ou le site nomme une communauté de la messe
     * traditionnelle : le filtre de l'app les liste toutes, sans ouvrir un seul morceau.
     */
    readonly e: readonly ExtractedChurch[];
  };
  /** Toutes les autres. */
  readonly quiet: QuietTiles;
  /** « nom|code postal|lat|lon|nombre d'églises ». */
  readonly towns: readonly string[];
};

const round = (degrees: number): number => Number(degrees.toFixed(DECIMALS));
const clean = (text: string | null): string => (text ?? '').replace(/\s+/gu, ' ').trim();

/** Vrai si une église a un horaire, et n'est pas là seulement pour sa communauté. */
export const hasTimes = (church: ExtractedChurch): boolean => church[8].length + church[9].length > 0;

/** Liste de textes différents, et le rang de chacun. */
function createRanks() {
  const ranks = new Map<string, number>();
  return {
    rank: (text: string): number => {
      const known = ranks.get(text) ?? ranks.size;
      ranks.set(text, known);
      return known;
    },
    list: (): string[] => [...ranks.keys()],
  };
}

const readMinute = (moment: string): number =>
  Number(moment.slice(11, 13)) * 60 + Number(moment.slice(14, 16));
const countDays = (from: string, to: string): number =>
  Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from)) / DAY_MS);

/** Dates à partir du jour du relevé ; une fin absente, ou un autre jour que minuit, est inconnue. */
function writeDates(events: readonly { start: string; end: string | null }[], today: string): number[] {
  return events
    .map(({ start, end }): [number, number, number] => {
      const [day, minute] = [countDays(today, start), readMinute(start)];
      const last = end === null ? 0 : (countDays(today, end) - day) * DAY_MINUTES + readMinute(end);
      return [day, minute, last > minute && last <= DAY_MINUTES ? last : 0];
    })
    .filter(([day]) => day >= 0)
    .sort((one, other) => one[0] - other[0] || one[1] - other[1])
    .flat();
}

/** Site de la paroisse de chaque église ; `null` : elle n'en a pas, et aucun horaire ne viendra d'elle. */
function readSites({ parishes, websites }: ConfessioRows): (church: ConfessioChurch) => string | null {
  const known = new Set(websites.map(({ uuid }) => uuid));
  const ofParish = new Map(parishes.map(({ uuid, website_uuid }) => [uuid, website_uuid]));
  return ({ parish_uuid }) => {
    const site = ofParish.get(parish_uuid) ?? null;
    return site !== null && known.has(site) ? site : null;
  };
}

type Times = {
  readonly site: string;
  readonly sentences: readonly string[];
  readonly dates: readonly number[];
};

/** Horaires de chaque église, d'après les sites des paroisses. */
function readTimes(schedulings: readonly ConfessioScheduling[], today: string): Map<string, Times> {
  const times = new Map<string, Times>();
  for (const { website_uuid: site, schedules_by_churches, events_by_churches } of schedulings) {
    for (const { church_uuid, schedules } of schedules_by_churches) {
      const sentences = [...new Set(schedules.map(({ explanation }) => clean(explanation)))];
      times.set(church_uuid, { site, sentences: sentences.filter((text) => text !== ''), dates: [] });
    }
    for (const { church_uuid, events } of events_by_churches) {
      const known = times.get(church_uuid) ?? { site, sentences: [] };
      times.set(church_uuid, { ...known, dates: writeDates(events, today) });
    }
  }
  for (const [church, { sentences, dates }] of times)
    if (sentences.length + dates.length === 0) times.delete(church);
  return times;
}

function listTowns(churches: readonly ConfessioChurch[]): string[] {
  const towns = new Map<string, ConfessioChurch[]>();
  for (const church of churches) {
    const key = `${clean(church.city)}|${clean(church.zipcode)}`;
    if (!key.startsWith('|')) towns.set(key, [...(towns.get(key) ?? []), church]);
  }
  const average = (numbers: readonly number[]) =>
    (numbers.reduce((sum, number) => sum + number, 0) / numbers.length).toFixed(3);
  return [...towns]
    .sort(([one], [other]) => (one < other ? -1 : 1))
    .map(([key, own]) => {
      const [lat, lon] = [average(own.map((c) => c.latitude)), average(own.map((c) => c.longitude))];
      return `${key}|${lat}|${lon}|${own.length}`;
    });
}

const readPlace = ({ name, address, zipcode, city, latitude, longitude }: ConfessioChurch) =>
  [clean(name), clean(address), clean(zipcode), clean(city), round(latitude), round(longitude)] as const;

/**
 * @param startedAt Moment du téléchargement : ce qui change après lui viendra par les mises à jour de l'app.
 * @param today Jour du relevé, en France.
 */
export function extractConfessio(rows: ConfessioRows, startedAt: string, today: string): ConfessioExtract {
  const urls = new Map(rows.websites.map(({ uuid, home_url }) => [uuid, home_url.trim()]));
  const findSite = readSites(rows);
  const findUrl = (church: ConfessioChurch) => urls.get(findSite(church) ?? '') ?? '';
  const findCommunity = (church: ConfessioChurch) =>
    readCommunity({ name: church.name, website: findUrl(church) });
  const churches = rows.churches
    .filter(({ is_active, name }) => is_active && clean(name) !== '')
    .filter((church) => isListed(findCommunity(church)))
    .sort((one, other) => (one.uuid < other.uuid ? -1 : 1));
  const times = readTimes(rows.schedulings, today);
  const isApart = (church: ConfessioChurch) => times.has(church.uuid) || findCommunity(church) !== null;
  const [sentences, sites] = [createRanks(), createRanks()];
  const e = churches.filter(isApart).map((church): ExtractedChurch => {
    const known = times.get(church.uuid);
    return [
      ...readPlace(church),
      ...([findUrl(church), church.uuid, (known?.sentences ?? []).map(sentences.rank)] as const),
      ...([known?.dates ?? [], sites.rank(known?.site ?? findSite(church) ?? '')] as const),
    ];
  });
  const quiet = churches
    .filter((church) => !isApart(church))
    .map((church) => ({ fields: [church.uuid, ...readPlace(church)] as const, url: findUrl(church) }));
  return {
    churches: { le: today, depuis: startedAt, x: sentences.list(), s: sites.list(), e },
    quiet: splitQuietChurches(quiet),
    towns: listTowns(churches),
  };
}
