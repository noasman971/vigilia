/**
 * Phrases de Confessio qui valent pour toute l'année : « Toutes les semaines le samedi de 17:30 à 18:00. ». Les dates d'un
 * relevé s'épuisent en deux ou trois semaines ; sans réseau, ces phrases disent encore l'horaire habituel. Une phrase qui a une
 * exception, une saison ou une date n'est pas lue : il faudrait deviner. Pur.
 */
import type { HourRule } from './church-types.ts';

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const;
const EVERY_DAY = 127;
/** Dit à côté de l'heure : elle ne vient pas d'une date annoncée. */
export const USUAL_NOTE = 'Horaire habituel, à vérifier';

const DAY = `(?:${DAYS.join('|')})`;
const HOUR = String.raw`(\d\d):(\d\d)`;
const WEEKLY = new RegExp(
  `^(?:Toutes les semaines les? (${DAY}(?:(?:, | et )${DAY})*)|Tous les jours) ` +
    `(?:de ${HOUR} à ${HOUR}|à partir de ${HOUR})\\.?$`,
  'u',
);

const readDays = (words: string | undefined): number =>
  words === undefined
    ? EVERY_DAY
    : words.split(/, | et /u).reduce((mask, name) => mask | (1 << DAYS.findIndex((day) => day === name)), 0);

const toMinute = (hour: string | undefined, minute: string | undefined): number =>
  Number(hour ?? 0) * 60 + Number(minute ?? 0);

/** Règles que disent ces phrases ; celles qu'on ne sait pas lire en entier sont laissées. */
export const readWeeklyRules = (sentences: readonly string[]): readonly HourRule[] =>
  sentences.flatMap((sentence): HourRule[] => {
    const match = WEEKLY.exec(sentence);
    if (match === null) return [];
    const [, days, startHour, startMinute, endHour, endMinute, fromHour, fromMinute] = match;
    const start = toMinute(startHour ?? fromHour, startMinute ?? fromMinute);
    return [[readDays(days), start, toMinute(endHour, endMinute), 0, 0, USUAL_NOTE]];
  });
