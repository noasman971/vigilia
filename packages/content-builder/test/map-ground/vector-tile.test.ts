// Une tuile du fichier : ses couches, ses mots, ses points.
import { expect, it } from 'vitest';
import { readVectorTile } from '../../src/map-ground/vector-tile.ts';
import { writeVectorTile } from './tile-fixtures.ts';

it('rend chaque couche, ses formes et leurs mots, en 1 024 unités de côté', () => {
  const layers = readVectorTile(
    writeVectorTile({
      place: [{ kind: 'point', parts: [[[2048, 4]]], tags: { class: 'city', name: 'Évreux', rank: 7 } }],
      water: [
        {
          kind: 'polygon',
          parts: [
            [
              [0, 0],
              [400, 0],
              [400, 400],
            ],
            [
              [-40, 8],
              [40, 8],
              [40, 80],
            ],
          ],
        },
      ],
    }),
  );
  expect(layers.get('place')).toEqual([
    { kind: 'point', parts: [[[512, 1]]], tags: { class: 'city', name: 'Évreux', rank: 7 } },
  ]);
  expect(layers.get('water')?.[0]?.parts).toEqual([
    [
      [0, 0],
      [100, 0],
      [100, 100],
    ],
    [
      [-10, 2],
      [10, 2],
      [10, 20],
    ],
  ]);
  expect(layers.get('building')).toBeUndefined();
});
