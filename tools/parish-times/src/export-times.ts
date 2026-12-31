/** L'export lu par l'app : les horaires sûrs de chaque église, ou le lien de la page qui les annonce. */
import { isExcluded } from './address.ts';
import { isAnnouncement } from './announcement.ts';
import { listSitePlaces, readNow, type Store } from './store.ts';
import { findSubject, LARGEST_GROUP } from './subject.ts';
import type { SitePlace, TimeRule } from './types.ts';

/** Un texte que l'on n'a pas revu sur le site depuis ce temps n'est plus un horaire. */
const STALE_DAYS = 30;
const DAY_MS = 86_400_000;
const MOST_SOURCES = 3;

type MentionRow = {
  readonly id: number;
  readonly page: string;
  readonly host: string;
  readonly heading: string;
  readonly text: string;
  readonly rules: string;
  readonly doubts: string;
  readonly appeared_at: string;
  readonly seen_at: string;
};

type OwnMention = MentionRow & { readonly isSure: boolean };

export type SiteTimes = {
  readonly rules: readonly TimeRule[];
  /** Dernier changement des passages retenus ; vide : aucun. */
  readonly changedAt: string;
  readonly sources: readonly { readonly url: string; readonly seen: string }[];
};

const areSameRules = (one: readonly TimeRule[], other: readonly TimeRule[]): boolean =>
  JSON.stringify(one.map(String).sort()) === JSON.stringify(other.map(String).sort());

const readRules = (text: string): TimeRule[] => JSON.parse(text) as TimeRule[];

/** « 15h30 » ici et « 15h30 à 16h » là : c'est le même horaire, avec sa fin. */
function completeRule(rule: TimeRule, all: readonly TimeRule[]): TimeRule {
  if (rule[2] !== 0) return rule;
  const [days, start, , rank] = rule;
  return (
    all.find((other) => other[2] !== 0 && other[0] === days && other[1] === start && other[3] === rank) ??
    rule
  );
}

/**
 * Deux passages qui donnent des heures différentes pour le même jour : l'un est vieux, ou parle d'une autre église. On ne sait pas
 * lequel. @returns `null` : ils se contredisent.
 */
function mergeRules(mentions: readonly MentionRow[]): TimeRule[] | null {
  const all = mentions.flatMap(({ rules }) => readRules(rules));
  const perDay = new Map<string, Map<number, string[]>>();
  const merged = new Map<string, TimeRule>();
  for (const { id, rules } of mentions) {
    for (const rule of readRules(rules).map((one) => completeRule(one, all))) {
      merged.set(String(rule), rule);
      for (let day = 0; day < 7; day++) {
        if (((rule[0] >> day) & 1) === 0) continue;
        const key = `${day} ${rule[3]}`;
        const byMention = perDay.get(key) ?? new Map<number, string[]>();
        byMention.set(id, [...(byMention.get(id) ?? []), `${rule[1]}-${rule[2]}`].sort());
        perDay.set(key, byMention);
      }
    }
  }
  const hasConflict = [...perDay.values()].some(
    (byMention) => new Set([...byMention.values()].map((hours) => [...new Set(hours)].join())).size > 1,
  );
  return hasConflict ? null : [...merged.values()];
}

function listSources(mentions: readonly MentionRow[]): SiteTimes['sources'] {
  const byUrl = new Map(mentions.map(({ page, seen_at: seen }) => [page, seen.slice(0, 10)]));
  return [...byUrl].slice(0, MOST_SOURCES).map(([url, seen]) => ({ url, seen }));
}

/** Ce que les sites disent d'une église : ses horaires sûrs, et les pages qui en parlent. */
function gather(mentions: readonly OwnMention[], year: number): SiteTimes {
  const sure = mentions.filter(({ isSure }) => isSure);
  const rules = mergeRules(sure) ?? [];
  return {
    rules,
    changedAt: sure.reduce((last, { appeared_at: at }) => (at > last ? at : last), ''),
    sources: listSources(
      rules.length > 0
        ? sure
        : mentions.filter(({ text, doubts }) => isAnnouncement(text, JSON.parse(doubts) as string[], year)),
    ),
  };
}

/** Partage les passages d'un site entre ses églises. Sans savoir de laquelle il s'agit, chacune n'en a que le lien. */
function shareMentions(store: Store, host: string, places: readonly SitePlace[], since: string) {
  const isDiocese =
    store.find<{ is_diocese: number }>('SELECT is_diocese FROM sites WHERE host = ?', host)?.is_diocese === 1;
  const rows = store.list<MentionRow>(
    `SELECT m.*, p.host FROM mentions m JOIN pages p ON p.url = m.page JOIN sites s ON s.host = p.host
     WHERE p.host = ? AND m.is_present AND s.refused_at = '' AND substr(m.seen_at, 1, 10) >= ? ORDER BY m.id`,
    ...[host, since],
  );
  const shared = new Map<string, OwnMention[]>();
  const give = ({ id }: SitePlace, mention: OwnMention) =>
    shared.set(id, [...(shared.get(id) ?? []), mention]);
  for (const row of rows) {
    const subject = findSubject(
      { places, isDiocese },
      { url: row.page, heading: row.heading, text: row.text },
    );
    if (subject.length > 0) for (const place of subject) give(place, { ...row, isSure: row.doubts === '[]' });
    else if (!isDiocese && places.length <= LARGEST_GROUP)
      for (const place of places) give(place, { ...row, isSure: false });
  }
  return shared;
}

export function readSiteTimes(store: Store, today = readNow().slice(0, 10)): Map<string, SiteTimes> {
  const since = new Date(Date.parse(today) - STALE_DAYS * DAY_MS).toISOString().slice(0, 10);
  const all = new Map<string, OwnMention[]>();
  const hosts = store.list<{ host: string }>(
    'SELECT DISTINCT p.host FROM pages p JOIN mentions m ON m.page = p.url WHERE m.is_present ORDER BY p.host',
  );
  for (const { host } of hosts)
    for (const [id, mentions] of shareMentions(store, host, listSitePlaces(store, host), since))
      all.set(id, [...(all.get(id) ?? []), ...mentions]);
  return new Map([...all].map(([id, mentions]) => [id, gather(mentions, Number(today.slice(0, 4)))]));
}

type PlaceRow = {
  readonly id: string;
  readonly name: string;
  readonly address: string;
  readonly town: string;
  readonly region: string;
  readonly country: string;
  readonly lat: number | null;
  readonly lon: number | null;
  readonly zone: string;
  readonly is_wanted: number;
};
type CorrectionRow = {
  readonly place: string;
  readonly rules: string;
  readonly note: string;
  readonly against: string;
  readonly made_at: string;
};

export type ExportedChurch = Omit<PlaceRow, 'is_wanted' | 'lat' | 'lon'> & {
  readonly lat: number;
  readonly lon: number;
  /** Faux : l'annuaire connaît déjà ses confessions ; elle n'est là que pour une correction. */
  readonly isWanted: boolean;
  /** Vide : renvoyer à la page de la paroisse. */
  readonly rules: readonly TimeRule[];
  readonly note?: string;
  readonly sources: SiteTimes['sources'];
  /** Jour où un signalement a fait corriger l'horaire. */
  readonly corrected?: string;
};
export type ParishTimes = {
  readonly made: string;
  readonly churches: readonly ExportedChurch[];
};

const NOTHING: SiteTimes = { rules: [], changedAt: '', sources: [] };

/** Le site a publié autre chose depuis la correction : il a repris la main. Sans savoir ce qu'il disait alors, elle tient. */
function isOvertaken({ made_at: made, against }: CorrectionRow, { rules, changedAt }: SiteTimes): boolean {
  const said = readRules(against);
  return said.length > 0 && rules.length > 0 && changedAt > made && !areSameRules(rules, said);
}

function exportPlace(place: PlaceRow, times: SiteTimes, correction?: CorrectionRow): ExportedChurch[] {
  const { id, name, address, town, region, country, lat, lon, zone } = place;
  if (lat === null || lon === null || zone === '' || isExcluded(name)) return [];
  const isWanted = place.is_wanted === 1;
  const own = { id, name, address, town, region, country, lat, lon, zone, isWanted };
  if (correction !== undefined && !isOvertaken(correction, times)) {
    const { note, rules, made_at: made } = correction;
    return [
      {
        ...{ ...own, rules: readRules(rules), sources: times.sources, corrected: made.slice(0, 10) },
        ...(note === '' ? {} : { note }),
      },
    ];
  }
  if (times.rules.length === 0 && times.sources.length === 0) return [];
  return [{ ...own, rules: times.rules, sources: times.sources }];
}

export function exportTimes(store: Store, today?: string): ParishTimes {
  const times = readSiteTimes(store, today);
  const corrections = new Map(
    store
      .list<CorrectionRow>('SELECT * FROM corrections')
      .map((correction) => [correction.place, correction]),
  );
  const places = [...new Set([...times.keys(), ...corrections.keys()])]
    .sort()
    .map((id) =>
      store.find<PlaceRow>(
        'SELECT id, name, address, town, region, country, lat, lon, zone, is_wanted FROM places WHERE id = ?',
        id,
      ),
    )
    .filter(
      (place) => place !== undefined && (place.is_wanted === 1 || corrections.has(place.id)),
    ) as PlaceRow[];
  return {
    made: readNow(),
    churches: places.flatMap((place) =>
      exportPlace(place, times.get(place.id) ?? NOTHING, corrections.get(place.id)),
    ),
  };
}
