/** Document « rosary » : les quatre séries de mystères et les prières, tirés des documents du propriétaire. */
import { readMysteries, type MysteryText } from './rosary-mysteries.ts';
import {
  readCompletePrayers,
  readMercyPrayers,
  readNamedPrayers,
  readSimplePrayers,
  splitForms,
} from './rosary-prayers.ts';
import type { RosarySources, WordParagraph } from './word-documents.ts';

/** Mot du nom de fichier de chaque série. Les noms des documents ont leurs propres fautes. */
export const SERIES_FILES = {
  joyful: /joyeux/i,
  sorrowful: /doul/i,
  glorious: /glorieux/i,
  luminous: /lumineux/i,
} as const;

export type SeriesKey = keyof typeof SERIES_FILES;

/** Document de la Miséricorde. */
export const MERCY_FILE = /miséricorde/i;

/** Série dont viennent les prières communes ; le contrôle compare les autres à elles. */
const PRAYERS_SERIES: SeriesKey = 'joyful';

function readSeries(document: readonly WordParagraph[], key: SeriesKey): MysteryText[] {
  const { simplified, complete } = splitForms(document);
  return readMysteries(simplified, complete, key);
}

/** Compose le document « rosary » (type `RosaryTexts` de l'app). */
export function composeRosary({ find, named }: RosarySources) {
  const { simplified, complete } = splitForms(find(SERIES_FILES[PRAYERS_SERIES]));
  return {
    mysteries: {
      joyful: readSeries(find(SERIES_FILES.joyful), 'joyful'),
      sorrowful: readSeries(find(SERIES_FILES.sorrowful), 'sorrowful'),
      glorious: readSeries(find(SERIES_FILES.glorious), 'glorious'),
      luminous: readSeries(find(SERIES_FILES.luminous), 'luminous'),
    },
    prayers: {
      ...readNamedPrayers(named),
      ...readSimplePrayers(simplified),
      ...readCompletePrayers(complete),
      ...readMercyPrayers(find(MERCY_FILE)),
    },
  };
}

export type RosaryDocument = ReturnType<typeof composeRosary>;
