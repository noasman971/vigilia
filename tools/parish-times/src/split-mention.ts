/** « Vendredi 17h à Saint-Pierre, samedi 16h à Sainte-Anne » : un passage par église. Pur. */
import { readClock, readTokens, spreadHours } from './clock-words.ts';
import { fold } from './fold.ts';
import { makeFingerprint } from './mention-finder.ts';
import { areSamePlaces, findNamedPlaces } from './subject.ts';
import { readTimes } from './time-reader.ts';
import type { Mention, SitePlace } from './types.ts';
import { DAY } from './vocabulary.ts';

type Share = { readonly name: string; readonly lines: string[] };

const hasHour = (line: string): boolean =>
  readTokens(spreadHours(fold(line))).some(
    (token) => (token.kind === 'hour' || token.kind === 'noon') && readClock(token)?.isSure === true,
  );

/** Range chaque ligne d'heures sous son église. @returns `null` : une ligne ne dit pas de laquelle elle parle. */
function shareLines(lines: readonly string[], places: readonly SitePlace[]) {
  const shares = new Map<string, Share>();
  const common: string[] = [];
  let [day, title] = ['', ''];
  for (const line of lines) {
    const [place] = findNamedPlaces(places, line);
    if (!hasHour(line)) {
      if (place !== undefined) [title, day] = [line, ''];
      else if (DAY.test(fold(line))) day = line;
      else common.push(line);
      continue;
    }
    const name = place === undefined ? title : line;
    if (name === '') return null;
    // Après « Saint-Pierre : 17h », une ligne sans nom ne se rattache à rien.
    if (place !== undefined) title = '';
    const [own] = findNamedPlaces(places, name);
    if (own === undefined) return null;
    const share = shares.get(own.id) ?? { name: place === undefined ? title : '', lines: [] };
    share.lines.push(DAY.test(fold(line)) || day === '' ? line : `${day} ${line}`);
    shares.set(own.id, share);
  }
  return { shares, common };
}

/** @param places Églises du site. Un passage qui n'en nomme pas une à chaque ligne d'heures reste entier. */
export function splitMention(mention: Mention, places: readonly SitePlace[]): Mention[] {
  if (mention.rules.length === 0 || areSamePlaces(places)) return [mention];
  const [first = '', ...rest] = mention.text.split('\n');
  const isTitle = !hasHour(first);
  const shared = shareLines(isTitle ? rest : [first, ...rest], places);
  if (shared === null) {
    // « Samedi 16h / Sainte-Anne / Dimanche 9h » : son nom vaut-il pour l'heure d'avant, ou d'après ?
    const isMixed =
      rest.filter(hasHour).length > 1 && rest.some((line) => findNamedPlaces(places, line).length > 0);
    return [isMixed ? { ...mention, doubts: [...mention.doubts, 'plusieurs églises mêlées'] } : mention];
  }
  if (shared.shares.size === 0) return [mention];
  return [...shared.shares.values()].map(({ name, lines }) => {
    const text = [isTitle ? first : '', ...shared.common, name, ...lines]
      .filter((line) => line !== '')
      .join('\n');
    return {
      heading: mention.heading,
      text,
      ...readTimes(lines.join(' ; ')),
      fingerprint: makeFingerprint(text),
    };
  });
}
