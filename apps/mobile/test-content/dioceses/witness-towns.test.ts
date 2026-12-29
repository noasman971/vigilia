// Villes témoins face aux vraies limites. Elles viennent de « npm run contenu:dioceses », que ni la CI ni un clone n'ont lancé : sans
// elles, ces tests se sautent.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { DioceseLimits } from '@vigilia/content-schema';
import { describe, expect, test } from 'vitest';
import { findDiocese } from '../../src/dioceses/find-diocese.ts';

const LIMITS_PATH = fileURLToPath(
  new URL('../../../../content/private/bibliotheque/dioceses-openstreetmap/limites.json', import.meta.url),
);
const limits: DioceseLimits | null = existsSync(LIMITS_PATH)
  ? (JSON.parse(readFileSync(LIMITS_PATH, 'utf8')) as { documents: { 'dioceses/limits': DioceseLimits } })
      .documents['dioceses/limits']
  : null;

type Town = readonly [name: string, lat: number, lon: number, diocese: string | null];

/** Limites qui ne suivent pas le département, villes voisines de deux diocèses. */
const TOWNS: readonly Town[] = [
  ['Paris', 48.853, 2.3499, 'paris'],
  ['Cergy', 49.0364, 2.0761, 'pontoise'],
  ['Versailles', 48.8049, 2.1204, 'versailles'],
  ['Marseille', 43.2965, 5.3698, 'marseille'],
  ['Aubagne', 43.2927, 5.5708, 'marseille'],
  ['Aix-en-Provence', 43.5297, 5.4474, 'aix'],
  ['Lyon', 45.764, 4.8357, 'lyon'],
  ['Roanne', 46.0367, 4.0689, 'lyon'],
  ['Saint-Étienne', 45.4397, 4.3872, 'saint-etienne'],
  ['Lille', 50.6292, 3.0573, 'lille'],
  ['Dunkerque', 51.0343, 2.3768, 'lille'],
  ['Douai', 50.3704, 3.0798, 'cambrai'],
  ['Le Havre', 49.4944, 0.1079, 'le-havre'],
  ['Rouen', 49.4432, 1.0993, 'rouen'],
  ['Dieppe', 49.9229, 1.0775, 'rouen'],
  ['Reims', 49.2583, 4.0317, 'reims'],
  ['Charleville-Mézières', 49.7735, 4.7206, 'reims'],
  ['Châlons-en-Champagne', 48.9567, 4.3631, 'chalons'],
  ['Montbéliard', 47.5103, 6.8017, 'belfort'],
  ['Besançon', 47.2378, 6.0241, 'besancon'],
  ['Vesoul', 47.6235, 6.1558, 'besancon'],
  ['Annecy', 45.8992, 6.1294, 'annecy'],
  ['Albertville', 45.6755, 6.3927, 'chambery'],
  ['Châteauroux', 46.8103, 1.6913, 'bourges'],
  ['Évreux', 49.0241, 1.1508, 'evreux'],
  ['Honfleur', 49.4197, 0.2331, 'bayeux'],
];

/** Un quai, une île, une cale : le trait simplifié ne doit pas les laisser en mer. */
const SHORES: readonly Town[] = [
  ['Vieux-Port de Marseille', 43.2951, 5.3735, 'marseille'],
  ['Saint-Malo, dans les murs', 48.6493, -2.0257, 'rennes'],
  ['Mont-Saint-Michel', 48.6361, -1.5115, 'coutances'],
  ['Bréhat', 48.846, -2.998, 'saint-brieuc'],
  ['Île de Sein', 48.037, -4.853, 'quimper'],
  ['Ouessant', 48.457, -5.096, 'quimper'],
  ['Port de l’île d’Yeu', 46.7277, -2.3476, 'lucon'],
  ['Le Palais, Belle-Île', 47.3478, -3.1535, 'vannes'],
  ['Porquerolles', 42.999, 6.203, 'frejus'],
  ['Porto-Vecchio', 41.5903, 9.288, 'ajaccio'],
  ['Hendaye', 43.3743, -1.7745, 'bayonne'],
  ['Calais', 50.9672, 1.8595, 'arras'],
];

const OVERSEAS: readonly Town[] = [
  ['Fort-de-France', 14.6161, -61.0588, 'fort-de-france'],
  ['Pointe-à-Pitre', 16.2411, -61.5331, 'basse-terre'],
  ['Saint-Barthélemy', 17.896, -62.852, 'basse-terre'],
  ['Saint-Martin', 18.067, -63.082, 'basse-terre'],
  ['Cayenne', 4.9224, -52.3135, 'cayenne'],
  ['Saint-Denis de La Réunion', -20.8789, 55.4481, 'la-reunion'],
  ['Nouméa', -22.2758, 166.458, 'noumea'],
  ['Papeete', -17.5516, -149.5585, 'papeete'],
  ['Nuku Hiva', -8.9111, -140.0997, 'taiohae'],
  ['Mata-Utu', -13.2825, -176.1764, 'wallis'],
  ['Saint-Pierre', 46.7811, -56.1764, 'la-rochelle'],
  ['Miquelon', 47.1003, -56.379, 'la-rochelle'],
  ['Lifou', -20.95, 167.25, 'noumea'],
  ['Bora-Bora', -16.5, -151.74, 'papeete'],
  ['Marie-Galante', 15.94, -61.27, 'basse-terre'],
  ['Futuna', -14.29, -178.13, 'wallis'],
];

/** À l'étranger, en mer, ou sans diocèse connu : l'app ne nomme personne. */
const NOWHERE: readonly Town[] = [
  ['Genève', 46.2044, 6.1432, null],
  ['Kehl', 48.5733, 7.8152, null],
  ['Londres', 51.5, -0.12, null],
  ['Monaco, cathédrale', 43.7303, 7.4226, null],
  ['Monaco, Saint-Charles', 43.7407, 7.4258, null],
  ['Monaco, Fontvieille', 43.7287, 7.4163, null],
  ['Mamoudzou', -12.7806, 45.2278, null],
  ['Golfe de Gascogne', 45.5, -4, null],
];

describe.skipIf(limits === null)('villes témoins', () => {
  test.each([
    ['villes', TOWNS],
    ['bords de mer', SHORES],
    ['outre-mer', OVERSEAS],
    ['ailleurs', NOWHERE],
  ])('%s', (_, towns) => {
    if (limits === null) return;
    const found = towns.map(([name, lat, lon]) => [name, findDiocese(limits, { lat, lon })]);
    expect(found).toEqual(towns.map(([name, , , diocese]) => [name, diocese]));
  });

  test('à Beausoleil et à Cap-d’Ail, contre Monaco, c’est encore Nice', () => {
    if (limits === null) return;
    expect(findDiocese(limits, { lat: 43.7427, lon: 7.4234 })).toBe('nice');
    expect(findDiocese(limits, { lat: 43.7205, lon: 7.4043 })).toBe('nice');
  });
});
