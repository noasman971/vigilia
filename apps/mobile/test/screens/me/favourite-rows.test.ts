// Favoris de « Moi » : chacun retrouve son nom et son écran ; une prière que l'app n'a plus ne laisse pas de ligne vide.
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { PRAYERS } from '../../../src/devotions/prayer-catalogue.ts';
import { MYSTERY_SERIES } from '../../../src/devotions/rosary-steps.ts';
import type { Favourite } from '../../../src/personal/personal.ts';
import { listFavouriteRows } from '../../../src/screens/me/favourite-rows.ts';
import { nameHour } from '../../../src/screens/office/hours.ts';
import { SERIES_NAMES } from '../../../src/screens/rosary/rosary-words.ts';

const rowOf = (kind: Favourite['kind'], id: string) => listFavouriteRows([{ kind, id }])[0];

describe('listFavouriteRows', () => {
  test('le plus récent en tête, chacun sa clé', () => {
    const favourites = [
      { kind: 'hour', id: 'compline' },
      { kind: 'angelus', id: 'angelus' },
      { kind: 'rosary', id: 'mercy' },
    ] as const;
    const rows = listFavouriteRows(favourites);
    expect(rows.map(({ href }) => href)).toEqual([
      { pathname: '/chapelet', params: { forme: 'mercy' } },
      '/angelus',
      { pathname: '/office', params: { heure: 'complies' } },
    ]);
    expect(new Set(rows.map(({ key }) => key)).size).toBe(3);
  });

  test('chaque heure et chaque série de mystères ouvrent la leur', () => {
    for (const hour of OFFICE_HOURS) expect(rowOf('hour', hour)?.title).toBe(nameHour(hour));
    expect(new Set(OFFICE_HOURS.map((hour) => JSON.stringify(rowOf('hour', hour)?.href))).size).toBe(8);
    for (const serie of MYSTERY_SERIES) {
      const href = { pathname: '/chapelet', params: { serie } };
      expect(rowOf('rosary', serie)).toMatchObject({ title: SERIES_NAMES[serie], href });
    }
  });

  test('chaque prière du catalogue s’ouvre par sa clé ; une clé inconnue se saute', () => {
    for (const { id, title } of PRAYERS) {
      expect(rowOf('prayer', id)).toMatchObject({
        title,
        href: { pathname: '/priere/[id]', params: { id } },
      });
    }
    expect(rowOf('prayer', 'priere-retiree')).toBeUndefined();
    expect(rowOf('hour', 'heure-inconnue')).toBeUndefined();
  });
});
