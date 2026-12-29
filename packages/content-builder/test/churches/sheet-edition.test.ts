// La ligne « edition » des fiches, écrite d'après les données.
import { describe, expect, it } from 'vitest';
import type { ExtractedChurch } from '../../src/churches/confessio-extract.ts';
import { splitQuietChurches } from '../../src/churches/quiet-tiles.ts';
import { replaceEdition, writeConfessioEdition, writeMapEdition } from '../../src/churches/sheet-edition.ts';

const church = (sentences: number[], dates: number[]): ExtractedChurch => [
  ...(['Saint-Un', '', '28000', 'Ville-Essai', 48, 2, '', 'id'] as const),
  ...([sentences, dates, 0] as const),
];
const quiet = splitQuietChurches(
  Array.from({ length: 1200 }, (_, rank) => ({
    fields: [`q${String(rank)}`, 'Église', '', '28000', 'Ville-Essai', 48, 2 + rank / 1000] as const,
    url: '',
  })),
);

describe('édition d’une fiche', () => {
  it('Confessio : toutes les églises, celles qui ont un horaire, et le dernier créneau', () => {
    const churches = {
      ...{ le: '2026-12-28', depuis: '2026-12-28T10:00:00.000Z', x: [], s: [] },
      e: [church([0], []), church([], [0, 600, 660, 5, 1320, 0]), church([], [])],
    };
    expect(writeConfessioEdition({ churches, quiet, towns: [] })).toBe(
      "1 203 églises de France, relevé du 28 décembre 2026 : 2 ont un horaire, 1 201 n'en ont pas ; " +
        "créneaux jusqu'au 2 janvier 2027.",
    );
  });

  it('OpenStreetMap : lieux, pays et points écartés', () => {
    const place = (country: string) =>
      [
        ...(['Oratoire', '', '', '', country, 48, 2] as const),
        ...(['', 'node/1', 'FSSP', []] as const),
      ] as const;
    const document = {
      ...{ le: '2026-12-28', x: [] },
      e: [place('FR'), place('FR'), place('BE')],
      f: [[48, 2]] as const,
    };
    expect(writeMapEdition(document, 54)).toBe(
      '3 lieux dans 2 pays, sur 54 demandés ; 1 points de lieux écartés ; relevé du 28 décembre 2026.',
    );
  });

  it('remplace cette ligne, et elle seule', () => {
    const sheet = '{\n  "id": "essai",\n  "edition": "Ancienne, dite « $& ».",\n  "authors": ["Essai"]\n}\n';
    expect(replaceEdition(sheet, 'Nouvelle « $1 ».')).toBe(
      '{\n  "id": "essai",\n  "edition": "Nouvelle « $1 ».",\n  "authors": ["Essai"]\n}\n',
    );
    expect(() => replaceEdition('{\n  "id": "essai"\n}\n', 'Nouvelle.')).toThrow('sans ligne « edition »');
  });
});
