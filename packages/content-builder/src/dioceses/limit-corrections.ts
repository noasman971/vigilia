/**
 * Zones qu'OpenStreetMap met dans deux diocèses à la fois, ou dans aucun, et ce qu'il en est vraiment. Les corriger ici, et non dans
 * le relevé : `npm run contenu:dioceses` le refait. Il s'arrête sur une zone qui n'est pas dans cette table, et sur une correction
 * devenue inutile. Pur.
 */
import type { Point } from './limits-download.ts';

/** Une ligne d'OpenStreetMap et les diocèses qu'elle borne. */
export type OwnedLine = { readonly points: readonly Point[]; readonly owners: string[] };

export type LimitCorrection = {
  /** Communes de la zone. */
  readonly communes: string;
  /** Cadre de la zone : sud, ouest, nord, est. Il ne contient aucune côte ni frontière du pays. */
  readonly box: readonly [south: number, west: number, north: number, east: number];
  /** Diocèses où OpenStreetMap la met. */
  readonly mapped: readonly string[];
  /** Son vrai diocèse ; `null` si rien ne le prouve : l'app n'y nomme personne, plutôt qu'un autre. */
  readonly diocese: string | null;
  /** Ce qui le dit. */
  readonly source: string;
};

/**
 * Le territoire compte, non le prêtre : au canon se nomme l'évêque du lieu, et une paroisse sert parfois une commune du diocèse voisin.
 * MessesInfo dit qui sert. Preuves lues le 29 décembre 2026.
 */
export const LIMIT_CORRECTIONS: readonly LimitCorrection[] = [
  {
    communes: 'Origny-le-Roux, Suré, Saint-Fulgent-des-Ormes (Orne)',
    box: [48.302, 0.376, 48.397, 0.48],
    mapped: [],
    diocese: 'seez',
    source:
      'Accord des évêques du Mans et de Séez, 30 août 2024 : confiées au Mans depuis 1996, reprises par Séez le 1er septembre 2024',
  },
  {
    communes: 'Arçonnay, Saint-Paterne - Le Chevain (Sarthe)',
    box: [48.379, 0.051, 48.44, 0.163],
    mapped: ['le-mans', 'seez'],
    diocese: null,
    source:
      'Servies par la paroisse d’Alençon, diocèse de Séez. Aucun acte trouvé ne dit si elles ont quitté Le Mans',
  },
  {
    communes: 'Les Aulneaux, Blèves (Sarthe)',
    box: [48.419, 0.31, 48.463, 0.371],
    mapped: ['le-mans', 'seez'],
    diocese: 'le-mans',
    source: 'Ordonnance de l’évêque du Mans, 20 septembre 2024',
  },
  {
    communes: 'Pont-Farcy et Pleines-Œuvres, à Tessy-Bocage (Manche)',
    box: [48.917, -1.08, 48.965, -0.987],
    mapped: ['bayeux', 'coutances'],
    diocese: 'coutances',
    source: 'Décret du Dicastère pour les évêques, 12 septembre 2025, en vigueur le 1er janvier 2026',
  },
  {
    communes: 'Ménil-Vin (Orne)',
    box: [48.832, -0.338, 48.861, -0.296],
    mapped: ['bayeux', 'seez'],
    diocese: 'seez',
    source: 'Liste des communes du diocèse de Séez ; celle de Bayeux ne l’a pas',
  },
  {
    communes: 'Armentières-sur-Avre, Chennebrun, Saint-Christophe-sur-Avre (Eure)',
    box: [48.664, 0.758, 48.717, 0.848],
    mapped: ['evreux', 'seez'],
    diocese: 'evreux',
    source: 'Annuaire du diocèse d’Évreux ; servies par Séez jusqu’au 1er janvier 2025',
  },
  {
    communes: 'Marolles (Oise)',
    box: [49.129, 3.079, 49.2, 3.151],
    mapped: ['beauvais', 'soissons'],
    diocese: 'beauvais',
    source: 'Liste des communes du diocèse de Beauvais ; Soissons la sert et l’écrit « diocèse de Beauvais »',
  },
  {
    communes: 'Courtieux (Oise)',
    box: [49.371, 3.069, 49.401, 3.098],
    mapped: ['beauvais', 'soissons'],
    diocese: 'beauvais',
    source: 'Liste des communes du diocèse de Beauvais ; Soissons la sert et l’écrit « Beauvais »',
  },
  {
    communes: 'Ameuvelle (Vosges)',
    box: [47.933, 5.926, 47.969, 5.973],
    mapped: ['besancon', 'saint-die'],
    diocese: 'besancon',
    source: 'Décret de l’archevêque de Besançon, 29 juin 2025 ; la liste de Saint-Dié ne l’a pas',
  },
  {
    communes: 'Solemont (Doubs)',
    box: [47.327, 6.674, 47.362, 6.731],
    mapped: ['belfort', 'besancon'],
    diocese: 'belfort',
    source:
      'Site du diocèse de Belfort-Montbéliard, paroisse Notre-Dame de Chatey ; la liste de Besançon ne l’a pas',
  },
  {
    communes: 'Tournon-Saint-Pierre (Indre-et-Loire)',
    box: [46.734, 0.908, 46.794, 0.982],
    mapped: [],
    diocese: 'tours',
    source:
      'Bulletin officiel du diocèse de Tours, n° 55 : l’archevêque de Tours en nomme le curé. Bourges la sert',
  },
  {
    communes: 'Orain (Côte-d’Or)',
    box: [47.59, 5.397, 47.634, 5.474],
    mapped: ['besancon', 'dijon'],
    diocese: null,
    source:
      'Dijon la garde dans sa liste, « gérée par le diocèse de Besançon », qui la compte dans la sienne. Aucun acte trouvé',
  },
  {
    communes: 'Un bord de Barges (Haute-Saône)',
    box: [47.849, 5.815, 47.861, 5.831],
    mapped: [],
    diocese: 'besancon',
    source: 'Décret de l’archevêque de Besançon, 29 juin 2025',
  },
];

/** Ajoute un diocèse à ceux d'une ligne, ou l'en ôte s'il y est : une ligne deux fois dans un diocèse ne le borne pas. */
export function toggleOwner(owners: string[], id: string): void {
  const rank = owners.indexOf(id);
  if (rank === -1) owners.push(id);
  else owners.splice(rank, 1);
}

/**
 * Vrai : une ligne qui n'a pas de voisin de part et d'autre. C'est une côte, une frontière du pays, ou le bord d'une zone mal
 * partagée.
 */
const isLoose = ({ owners }: OwnedLine): boolean => owners.length % 2 === 1;

const isInside = ([south, west, north, east]: LimitCorrection['box'], { points }: OwnedLine): boolean =>
  points.every(([lon, lat]) => lat >= south && lat <= north && lon >= west && lon <= east);

/** Diocèses qui prennent la zone ou la rendent. */
const listChanges = ({ mapped, diocese }: LimitCorrection): string[] => [
  ...mapped.filter((id) => id !== diocese),
  ...(diocese === null || mapped.includes(diocese) ? [] : [diocese]),
];

/** @throws Si une correction ne trouve plus sa zone : OpenStreetMap a changé, elle est à revoir. */
export function correctOwners(lines: readonly OwnedLine[], corrections: readonly LimitCorrection[]): void {
  for (const correction of corrections) {
    const edges = lines.filter((line) => isLoose(line) && isInside(correction.box, line));
    if (edges.length === 0)
      throw new Error(`Limites : la correction « ${correction.communes} » ne sert plus. À revoir.`);
    for (const { owners } of edges) for (const id of listChanges(correction)) toggleOwner(owners, id);
  }
}

/** Lignes seules qui se touchent. */
function gatherLoose(lines: readonly OwnedLine[]): OwnedLine[][] {
  const loose = lines.filter(isLoose);
  const endsOf = ({ points }: OwnedLine) => [points[0], points[points.length - 1]].map(String);
  const around = new Map<string, OwnedLine[]>();
  for (const line of loose)
    for (const end of endsOf(line)) around.set(end, [...(around.get(end) ?? []), line]);
  const seen = new Set<OwnedLine>();
  return loose.flatMap((start) => {
    if (seen.has(start)) return [];
    seen.add(start);
    const group = [start];
    // Le groupe grandit pendant qu'on le parcourt.
    for (const line of group) {
      for (const next of endsOf(line).flatMap((end) => around.get(end) ?? [])) {
        if (seen.has(next)) continue;
        seen.add(next);
        group.push(next);
      }
    }
    return [group];
  });
}

/**
 * Zones de deux diocèses ou d'aucun, encore sans correction. Leur bord touche plusieurs diocèses, comme le tour du pays ; une île ou
 * une enclave étrangère n'en touche qu'un.
 */
export function findUnsettled(
  lines: readonly OwnedLine[],
  corrections: readonly LimitCorrection[] = [],
): string[] {
  const unknown = corrections.filter(({ diocese }) => diocese === null);
  const shared = gatherLoose(lines)
    .filter((group) => !unknown.some(({ box }) => group.every((line) => isInside(box, line))))
    .map((group) => ({ group, owners: [...new Set(group.flatMap(({ owners }) => owners))] }))
    .filter(({ owners }) => owners.length > 1)
    .sort((one, other) => other.group.length - one.group.length);
  // Le plus long est le tour du pays.
  return shared.slice(1).map(({ group, owners }) => {
    const [lon, lat] = group[0]?.points[0] ?? [0, 0];
    return `${owners.toSorted().join(', ')} près de ${lat}, ${lon}`;
  });
}
