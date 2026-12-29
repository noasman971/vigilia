/**
 * Heures d'offices d'OpenStreetMap (`service_times`, écrites comme `opening_hours`), dites en phrases. Seule une écriture
 * comprise en entier est rendue : au premier mot inconnu, rien. Une heure devinée enverrait quelqu'un devant une porte close.
 */

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;
const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTH_NAMES = [
  ...['janvier', 'février', 'mars', 'avril', 'mai', 'juin'],
  ...['juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
] as const;
const RANK_NAMES: Readonly<Record<string, string>> = {
  1: 'premier',
  2: 'deuxième',
  3: 'troisième',
  4: 'quatrième',
  5: 'cinquième',
  '-1': 'dernier',
};

/** Fêtes que cette écriture compte depuis Pâques. */
const EASTER_NAMES: Readonly<Record<string, string>> = {
  easter: 'à Pâques',
  'easter -7 days': 'aux Rameaux',
  'easter +39 days': 'à l’Ascension',
  'easter +49 days': 'à la Pentecôte',
  'easter +60 days': 'à la Fête-Dieu',
};

const MONTH = `(?:${MONTHS.join('|')})`;
const DAY = `(?:${DAYS.join('|')})`;
const DATE = `${MONTH} (?:[12]\\d|3[01]|[1-9])`;
const CLOCK = String.raw`(?:[01]\d|2[0-3]):[0-5]\d`;
const RANKS = String.raw`\[(?:[1-5]|-1)(?:,(?:[1-5]|-1))*\]`;
const list = (item: string) => `${item}(?:,${item})*`;
const SEASON = `(?:${DATE}(?:-${DATE})?(?!:)|${MONTH}(?:-${MONTH})?(?! \\d)|easter(?: [+-]\\d+ days)?)`;
const DAY_ITEM = `(?:${DAY}(?:-${DAY}|${RANKS})?|PH|SH)`;
/** « Jul-Aug Su,PH 08:30,10:30 "Latin Mass" », « Dec 25 off », « Sa "Se renseigner" ». */
const RULE = new RegExp(
  `^(?:(?<seasons>${list(SEASON)}):?(?: |$))?(?<holidays>SH (?=${DAY}|PH))?(?:(?<days>${list(DAY_ITEM)})(?: |$))?` +
    `(?:(?<off>off)|(?<times>${list(`${CLOCK}(?:-${CLOCK})?`)})(?: open)?)?(?: ?"(?<comment>[^"]+)")?$`,
  'u',
);
/** Une virgule entre deux règles entières : « Su 10:00,Sa 18:00 ». */
const NEXT_RULE = new RegExp(`(?<=:\\d\\d|"|off|open)\\s*,\\s*(?=(?:${SEASON}|${DAY_ITEM}) ?)`, 'gu');

const joinWords = (words: readonly string[]): string =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} et ${words.at(-1)}`;

const nameMonth = (month: string): string => MONTH_NAMES[MONTHS.findIndex((name) => name === month)] ?? '';
const nameDay = (day: string): string => DAY_NAMES[DAYS.findIndex((name) => name === day)] ?? '';

/** « Dec 25 » : « 25 décembre ». */
const nameDate = (date: string): string => {
  const [month = '', day = ''] = date.split(' ');
  return `${day === '1' ? '1er' : day} ${nameMonth(month)}`;
};

function writeSeason(season: string): string | null {
  if (season.startsWith('easter')) return EASTER_NAMES[season] ?? null;
  const [first = '', last] = season.split('-');
  if (/\d/u.test(first)) return last ? `du ${nameDate(first)} au ${nameDate(last)}` : `le ${nameDate(first)}`;
  const name = nameMonth(first);
  return last ? `${/^[ao]/u.test(name) ? 'd’' : 'de '}${name} à ${nameMonth(last)}` : `en ${name}`;
}

function writeDays(item: string): string {
  if (item === 'PH') return 'les jours fériés';
  if (item === 'SH') return 'pendant les vacances scolaires';
  const ranks = /\[(.+)\]/u.exec(item)?.[1];
  const [first = '', last] = item
    .replace(/\[.+\]/u, '')
    .split('-')
    .map(nameDay);
  if (ranks !== undefined) {
    const names = ranks.split(',').map((rank) => RANK_NAMES[rank] ?? '');
    return names.length === 1
      ? `le ${names[0]} ${first} du mois`
      : `les ${joinWords(names)} ${first}s du mois`;
  }
  return last === undefined ? `le ${first}` : `du ${first} au ${last}`;
}

const writeTimes = (times: string): string =>
  joinWords(times.split(',').map((span) => (span.includes('-') ? `de ${span.replace('-', ' à ')}` : span)));

/** Les rangs d'un mois ont aussi des virgules : « Su[1,3],PH ». */
const splitDays = (days: string): string[] => days.split(/,(?![^[]*\])/u);

function writeRule(rule: string): string | null {
  const { seasons, holidays, days, off, times, comment } = RULE.exec(rule)?.groups ?? {};
  const seasonNames = (seasons?.split(',') ?? []).map(writeSeason);
  if (seasonNames.includes(null) || (seasons === undefined && days === undefined)) return null;
  const words = comment?.trim();
  const hours = off === undefined ? times && writeTimes(times) : 'pas d’office';
  const told = hours && words ? `${hours} (« ${words} »)` : (hours ?? (words && `« ${words} »`));
  if (!told) return null;
  const when = [
    ...(seasonNames.length > 0 ? [joinWords(seasonNames.flatMap((name) => name ?? []))] : []),
    ...(holidays === undefined ? [] : ['pendant les vacances scolaires']),
    ...(days === undefined ? [] : [joinWords(splitDays(days).map(writeDays))]),
  ].join(', ');
  return `${when.charAt(0).toUpperCase()}${when.slice(1)} : ${told}`;
}

/** Règles d'une étiquette, sans couper dans les guillemets ; les blancs autour des virgules s'en vont. */
const splitRules = (text: string): string[] => {
  const comments: string[] = [];
  return text
    .replace(/"([^"]*)"/gu, (comment) => `"${comments.push(comment) - 1}"`)
    .replace(NEXT_RULE, ';')
    .replaceAll('Easter', 'easter')
    .replace(/\s*,\s*/gu, ',')
    .split(';')
    .map((rule) => rule.replace(/\s+/gu, ' ').trim())
    .filter((rule) => rule !== '')
    .map((rule) => rule.replace(/"(\d+)"/gu, (_, rank: string) => comments[Number(rank)] ?? ''));
};

/** Phrases d'une étiquette `service_times` ; `null` : écriture qu'on ne sait pas lire en entier. */
export function writeServiceTimes(text: string): readonly string[] | null {
  const sentences = splitRules(text).map(writeRule);
  const known = sentences.filter((sentence) => sentence !== null);
  return known.length > 0 && known.length === sentences.length ? known : null;
}
