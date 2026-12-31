/** Ce qu'une page montre d'une prière en latin et en français, et ce qu'elle en fait lire. Pur. */
import { listTextUnits, type SpokenUnit } from '../listening/spoken-text.ts';
import type { SpokenLanguage } from '../listening/voices.ts';
import type { AppSettings } from '../preferences/settings.ts';

/** Vide : ce texte manque. */
export type Tongues = { readonly latin: string; readonly french: string };

/** Chaque verset et chaque « Orémus » commence une ligne. */
export const breakPrayerLines = (text: string): string =>
  text
    .replace(/\s*([℣℟]\.)/gu, '\n$1')
    .replace(/\s*(Orémus\.|Prions\.)\s*/gu, '\n$1 ')
    .trim();

/** Selon le réglage ; un texte absent laisse la place à l'autre. */
export const chooseTongues = ({ latin, french }: Tongues, language: AppSettings['language']) => ({
  showsLatin: latin !== '' && (language !== 'french' || french === ''),
  showsFrench: french !== '' && (language !== 'latin' || latin === ''),
});

export type SpokenPrayers = { readonly language: SpokenLanguage; readonly units: readonly SpokenUnit[] };

/**
 * Prières d'une page à faire lire : leur français montré, sinon leur latin. Une page n'a qu'une voix : une prière sans
 * français se tait parmi des prières françaises, jamais lue avec leur accent.
 */
export function listPrayerUnits(
  prayers: readonly (Tongues & { readonly place: string })[],
  language: AppSettings['language'],
): SpokenPrayers {
  const shown = prayers.map((prayer) => ({ ...prayer, ...chooseTongues(prayer, language) }));
  const french = shown.filter(({ showsFrench }) => showsFrench);
  const list = (spoken: readonly { readonly place: string; readonly text: string }[]) =>
    spoken.flatMap(({ place, text }) => listTextUnits(place, breakPrayerLines(text)));
  if (french.length > 0) {
    return { language: 'fr', units: list(french.map(({ place, french: text }) => ({ place, text }))) };
  }
  return { language: 'la', units: list(shown.map(({ place, latin: text }) => ({ place, text }))) };
}
