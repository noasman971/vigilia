// Où est le fichier de la planète, et comment on n'en demande que des morceaux.
import { describe, expect, it } from 'vitest';
import { createPoliteClient, USER_AGENT } from '../../src/churches/polite-client.ts';
import { createPlanetReader, findPlanetVersion } from '../../src/map-ground/planet-source.ts';

const FILES = `areas/monaco/20261228_231001_pt/done
areas/planet/20261220_080001_pt/done
areas/planet/20261220_080001_pt/tiles.pmtiles
areas/planet/20261227_080001_pt/done
areas/planet/20261227_080001_pt/tiles.pmtiles
areas/planet/20261229_080001_pt/tiles.pmtiles`;

describe('la version de la planète', () => {
  it('la dernière qui soit finie', () => {
    expect(findPlanetVersion(FILES)).toBe('20261227_080001_pt');
  });
  it('aucune : le dire', () => {
    expect(() => findPlanetVersion('areas/monaco/20261228_231001_pt/done')).toThrow(/planète/);
  });
});

function serve(answer: (init: RequestInit) => Response) {
  const asked: { url: string; headers: Headers }[] = [];
  const client = createPoliteClient({
    report: () => undefined,
    wait: () => Promise.resolve(),
    fetch: (url, init) => {
      asked.push({ url, headers: new Headers(init.headers) });
      return Promise.resolve(answer(init));
    },
  });
  return { asked, readRange: createPlanetReader(client, '20261227_080001_pt') };
}
const bytes = (length: number) => new Uint8Array(length).fill(7);

describe('la lecture d’un morceau', () => {
  it('demande ses octets, et eux seuls, au fichier fait pour être téléchargé', async () => {
    const { asked, readRange } = serve(() => new Response(bytes(50), { status: 206 }));
    expect(await readRange(100, 50)).toEqual(bytes(50));
    expect(asked[0]?.url).toBe('https://btrfs.openfreemap.com/areas/planet/20261227_080001_pt/tiles.pmtiles');
    expect(asked[0]?.headers.get('range')).toBe('bytes=100-149');
    expect(asked[0]?.headers.get('user-agent')).toBe(USER_AGENT);
  });

  it('refuse le fichier entier : il pèse 88 Go', async () => {
    const { asked, readRange } = serve(() => new Response(bytes(50), { status: 200 }));
    await expect(readRange(0, 50)).rejects.toThrow(/entier/);
    expect(asked).toHaveLength(1);
  });

  it('redemande un morceau arrivé incomplet', async () => {
    let turn = 0;
    const { asked, readRange } = serve(() => new Response(bytes(turn++ === 0 ? 20 : 50), { status: 206 }));
    expect(await readRange(0, 50)).toHaveLength(50);
    expect(asked).toHaveLength(2);
  });
});
