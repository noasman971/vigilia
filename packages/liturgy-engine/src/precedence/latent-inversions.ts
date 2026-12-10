/**
 * Inversions latentes (lot P10 ; ADR 0008, section 5.6 ; `docs/calendrier.md`, « Tableau des
 * préséances » ; `docs/fidelite.md`) : cas où l'ordre des nombres de DO contredit le tableau n. 91, sans
 * effet en 2020-2050. Écrit pour Vigilia (MPL-2.0) ; relevé à la conception (complément T4.5), à relire.
 *
 * Les n° 1 à 5 ne peuvent pas se rencontrer (dates disjointes) : un test sans base le vérifie de 1583
 * à 4099. Le n° 6 est réglé avant l'occurrence par T9. Le n° 7 est la décision `ascensionVigilMassRank`.
 * Les n° 8 et 9 sont sans effet.
 */

/** Sort d'une inversion latente. */
export type LatentInversionStatus = 'never-meets' | 'handled-by-transfer' | 'decision' | 'no-effect';

/** Une inversion latente. */
export type LatentInversion = {
  readonly id: number;
  /** Domaine où DO a ces nombres. */
  readonly domain: 'horas' | 'missa' | 'both';
  /** Numéros du tableau n. 91 : celui qui doit passer, celui que DO met au-dessus. */
  readonly precedence: { readonly expected: number; readonly inverted: number };
  readonly summary: string;
  readonly status: LatentInversionStatus;
  /** Décision du registre, pour le sort `decision`. */
  readonly decisionId: string | null;
};

/** Les neuf inversions latentes. */
export const LATENT_INVERSIONS: readonly LatentInversion[] = [
  {
    id: 1,
    domain: 'both',
    precedence: { expected: 22, inverted: 24 },
    summary:
      'Fêtes de IIIe classe à 4 (01-25r, 07-31, 08-04, 10-02, 10-04, 10-24, 12-03) au-dessus des féries du Carême (3.9).',
    status: 'never-meets',
    decisionId: null,
  },
  {
    id: 2,
    domain: 'both',
    precedence: { expected: 24, inverted: 25 },
    summary: 'Fête du 18 mars (03-18, 2.1) à égalité avec les féries de l’Avent (2.1) : le temporal gagne.',
    status: 'never-meets',
    decisionId: null,
  },
  {
    id: 3,
    domain: 'both',
    precedence: { expected: 18, inverted: 21 },
    summary: 'Vigiles de IIe classe (5 ; Pasc5-3 à 4.95 à l’office) au-dessus des Quatre-Temps (4.9).',
    status: 'never-meets',
    decisionId: null,
  },
  {
    id: 4,
    domain: 'both',
    precedence: { expected: 3, inverted: 4 },
    summary: 'Sacré-Cœur (6) sous l’Immaculée Conception (6.01) et l’Assomption (6.5).',
    status: 'never-meets',
    decisionId: null,
  },
  {
    id: 5,
    domain: 'both',
    precedence: { expected: 9, inverted: 10 },
    summary: 'Vigile de la Pentecôte (6) sous les jours dans les octaves de Pâques et de la Pentecôte (6.9).',
    status: 'never-meets',
    decisionId: null,
  },
  {
    id: 6,
    domain: 'both',
    precedence: { expected: 15, inverted: 8 },
    summary: 'Défunts (6) au-dessus d’un dimanche de IIe classe (5) : reportés au lundi 3 par T9.',
    status: 'handled-by-transfer',
    decisionId: null,
  },
  {
    id: 7,
    domain: 'missa',
    precedence: { expected: 16, inverted: 21 },
    summary:
      'Messe : vigile de l’Ascension (Pasc5-3) à 5, à égalité avec une fête de IIe classe un 11 ou 31 mai.',
    status: 'decision',
    decisionId: 'ascensionVigilMassRank',
  },
  {
    id: 8,
    domain: 'missa',
    precedence: { expected: 18, inverted: 24 },
    summary:
      'Messe : samedi des Quatre-Temps de l’Avent (Adv3-6) à 2.1 au lieu de 4.9 ; seule rencontre, 12-21, qui gagne de toute façon.',
    status: 'no-effect',
    decisionId: null,
  },
  {
    id: 9,
    domain: 'missa',
    precedence: { expected: 24, inverted: 25 },
    summary:
      'Messe : fêtes de IIIe classe de février à avril à 2.1 au lieu de 3 (égalité possible avec les féries de l’Avent, jamais rencontrées) : elles cèdent au Carême et battent la IVe classe.',
    status: 'no-effect',
    decisionId: null,
  },
];
