/** Place et pays des églises que la bibliothèque connaît : le fond de carte se fait autour d'elles. Pur. */
import * as z from 'zod';
import type { ChurchPlace } from './wanted-tiles.ts';

const rowsSchema = z.object({ e: z.array(z.array(z.unknown())) });
const handSchema = z.object({ churches: z.array(z.object({ lat: z.number(), lon: z.number() })) });

/** Où un relevé écrit la latitude (la longitude suit) et le pays ; sans pays, tout le relevé est du même. */
type Layout = {
  readonly name: RegExp;
  readonly latitude: number;
  readonly country: number | string;
  readonly isQuiet?: true;
};
/** Mêmes rangs que `church-types.ts` de l'app. */
const LAYOUTS: readonly Layout[] = [
  { name: /^churches\/confessio$/u, latitude: 4, country: 'FR' },
  { name: /^churches\/c\d+$/u, latitude: 5, country: 'FR', isQuiet: true },
  { name: /^churches\/[lei]\d+$/u, latitude: 5, country: 4 },
  { name: /^churches\/openstreetmap$/u, latitude: 5, country: 4 },
];

export function listChurchPlaces(
  documents: Iterable<readonly [name: string, content: unknown]>,
): ChurchPlace[] {
  return [...documents].flatMap(([name, content]): ChurchPlace[] => {
    if (name === 'churches/hand')
      return handSchema.parse(content).churches.map(({ lat, lon }) => ({ lat, lon, country: 'CA' }));
    const layout = LAYOUTS.find((own) => own.name.test(name));
    if (layout === undefined) return [];
    const { latitude, country, isQuiet } = layout;
    return rowsSchema.parse(content).e.map((row) => {
      const [lat, lon] = [row[latitude], row[latitude + 1]];
      const place = typeof country === 'string' ? country : row[country];
      if (typeof lat !== 'number' || typeof lon !== 'number' || typeof place !== 'string')
        throw new Error(`${name} : une église sans place ni pays à l’endroit attendu.`);
      return { lat, lon, country: place, ...(isQuiet === undefined ? {} : { isQuiet }) };
    });
  });
}
