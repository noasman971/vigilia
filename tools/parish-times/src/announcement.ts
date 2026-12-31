/** Un passage qui annonce vraiment des confessions, sans que l'on en sache l'heure sûre : l'app peut y renvoyer. Pur. */
import { readClock, readTokens, spreadHours } from './clock-words.ts';
import { fold } from './fold.ts';
import { DAY_OR_PERIOD, RELATIVE } from './vocabulary.ts';

/** Ces doutes disent que l'annonce a sans doute passé, ou qu'elle est d'une autre église. */
const PASSED = new Set([
  'page d’actualité ou datée',
  'titre qui parle d’une période',
  'date particulière',
  'document ancien',
  'ni la ville ni la rue sur la page',
]);
const YEAR = /\b(?:19|20)\d\d\b/gu;
const APPOINTMENT =
  /\b(rendez-vous|appointments?|appt|cita|agendamento|appuntamento|vereinbarung|umowieniu|afspraak|egyeztetes\w*)\b/u;

const hasHour = (text: string): boolean =>
  readTokens(text).some(
    (token) => (token.kind === 'hour' || token.kind === 'noon') && readClock(token)?.isSure === true,
  );

/** @param year Année en cours : un texte qui n'en nomme que d'autres est vieux. */
export function isAnnouncement(passage: string, doubts: readonly string[], year: number): boolean {
  if (doubts.some((words) => PASSED.has(words))) return false;
  const text = spreadHours(fold(passage));
  const years = [...text.matchAll(YEAR)].map(([written]) => Number(written));
  if (years.length > 0 && !years.some((written) => written >= year)) return false;
  return (DAY_OR_PERIOD.test(text) && (hasHour(text) || RELATIVE.test(text))) || APPOINTMENT.test(text);
}
