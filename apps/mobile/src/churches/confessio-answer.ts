/** Réponse de Confessio, contrôlée champ par champ : une ligne fausse est laissée, pas la page. Pur. */
import { isRecord } from '../preferences/stored-json.ts';
import { countDays } from './church-times.ts';

/** Horaire d'une église : phrases du site de la paroisse, et dates par trois comme dans le relevé. */
export type UpdatedChurch = readonly [id: string, sentences: readonly string[], dates: readonly number[]];

/** Ce que Confessio sait aujourd'hui du site d'une paroisse. */
export type SiteTimes = {
  readonly site: string;
  readonly updatedAt: string;
  readonly churches: readonly UpdatedChurch[];
};

/** Au-delà, ce n'est plus l'horaire d'une église. */
const LIMITS = { churches: 200, sentences: 80, letters: 400, events: 400 } as const;
const DAY_MINUTES = 1440;
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
/** Heure du lieu, sans fuseau : « 2027-01-02T10:30:00 ». */
const LOCAL_MOMENT = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)/u;

export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);
const isDay = (day: string): boolean =>
  !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);

type Moment = { readonly day: string; readonly minute: number };

function readMoment(value: unknown): Moment | null {
  const [, day = '', hour, minute] = typeof value === 'string' ? (LOCAL_MOMENT.exec(value) ?? []) : [];
  return isDay(day) ? { day, minute: Number(hour) * 60 + Number(minute) } : null;
}

/** Jours depuis le relevé, début, fin (0 : inconnue) ; vide si la date est fausse ou passée. */
function readEvent(value: unknown, release: string, today: string): readonly number[] {
  if (!isRecord(value)) return [];
  const [start, end] = [readMoment(value.start), readMoment(value.end)];
  if (start === null || start.day < today) return [];
  const last = end === null ? 0 : countDays(start.day, end.day) * DAY_MINUTES + end.minute;
  const isKnown = last > start.minute && last <= DAY_MINUTES;
  return [countDays(release, start.day), start.minute, isKnown ? last : 0];
}

const readList = (value: unknown, limit: number): readonly unknown[] =>
  Array.isArray(value) ? value.slice(0, limit) : [];

/** « nom@paroisse.example » : la même règle que l'assemblage de la bibliothèque (`church-emails.ts`, content-builder). */
const EMAIL = /(?:mailto:)?[\p{L}\p{N}._%+-]+@ ?(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}/gu;

/** Une adresse électronique est souvent celle d'une personne : elle ne va ni à l'écran, ni dans le téléphone. */
function removeEmails(text: string): string {
  const rest = text.replace(EMAIL, '');
  if (rest === text) return text;
  return rest
    .replace(/\(\s*\)/gu, '')
    .replace(/[\s:;,⇒-]+(?=[.,)]|$)/gu, '')
    .replace(/ {2,}/gu, ' ')
    .trim();
}

function readSentence(value: unknown): readonly string[] {
  const written = isRecord(value) && typeof value.explanation === 'string' ? value.explanation : '';
  const text = removeEmails(written.trim());
  return text === '' || text.length > LIMITS.letters ? [] : [text];
}

/** Dates dans l'ordre : le relevé les donne ainsi, et la première à venir est la prochaine. */
const sortDates = (events: readonly (readonly number[])[]): number[] =>
  events
    .filter((event) => event.length > 0)
    .sort((one, other) => (one[0] ?? 0) - (other[0] ?? 0) || (one[1] ?? 0) - (other[1] ?? 0))
    .flat();

function readSite(row: unknown, release: string, today: string): SiteTimes | null {
  if (!isRecord(row)) return null;
  const { website_uuid: site, updated_at: updatedAt, schedules_by_churches, events_by_churches } = row;
  if (!isUuid(site) || typeof updatedAt !== 'string' || Number.isNaN(Date.parse(updatedAt))) return null;
  if (!Array.isArray(schedules_by_churches) || !Array.isArray(events_by_churches)) return null;
  const churches = new Map<string, { sentences: readonly string[]; dates: readonly number[] }>();
  for (const entry of readList(schedules_by_churches, LIMITS.churches)) {
    if (!isRecord(entry) || !isUuid(entry.church_uuid)) continue;
    const sentences = readList(entry.schedules, LIMITS.sentences).flatMap(readSentence);
    churches.set(entry.church_uuid, { sentences: [...new Set(sentences)], dates: [] });
  }
  for (const entry of readList(events_by_churches, LIMITS.churches)) {
    if (!isRecord(entry) || !isUuid(entry.church_uuid)) continue;
    const events = readList(entry.events, LIMITS.events).map((event) => readEvent(event, release, today));
    const { sentences = [] } = churches.get(entry.church_uuid) ?? {};
    churches.set(entry.church_uuid, { sentences, dates: sortDates(events) });
  }
  const known = [...churches].map(([id, { sentences, dates }]): UpdatedChurch => [id, sentences, dates]);
  return {
    ...{ site, updatedAt: new Date(updatedAt).toISOString() },
    churches: known.filter(([, sentences, dates]) => sentences.length + dates.length > 0),
  };
}

export type SitesPage = {
  /** Lignes reçues, justes ou fausses : moins qu'une page entière, la liste est finie. */
  readonly received: number;
  readonly sites: readonly SiteTimes[];
};

/**
 * @param release Jour du relevé : les dates se comptent depuis lui.
 * @returns `null` si ce n'est pas une page de Confessio.
 */
export function readSitesPage(text: string, release: string, today: string): SitesPage | null {
  let page: unknown;
  try {
    page = JSON.parse(text);
  } catch {
    return null;
  }
  if (!Array.isArray(page)) return null;
  const sites = page.flatMap((row: unknown) => readSite(row, release, today) ?? []);
  return { received: page.length, sites };
}
