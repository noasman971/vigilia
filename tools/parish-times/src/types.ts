/** Ce que l'outil lit et garde. */

/** Règle d'horaire : jours (masque, dimanche = 1), début, fin (0 : inconnue), en minutes, et rang dans le mois (-1 : dernier, 0 : chaque semaine). */
export type TimeRule = readonly [days: number, start: number, end: number, rank: number];

export type PageLine = { readonly text: string; readonly isHeading: boolean };
export type PageLink = { readonly url: string; readonly text: string };

/** Un passage d'une page qui parle de confession. */
export type Mention = {
  readonly text: string;
  /** Titre au-dessus ; vide : aucun. */
  readonly heading: string;
  readonly rules: readonly TimeRule[];
  /** Ce que la lecture des heures n'a pas su dire. */
  readonly doubts: readonly string[];
  readonly fingerprint: string;
};

/** Une église, telle que son site la concerne. */
export type SitePlace = {
  readonly id: string;
  readonly name: string;
  readonly address: string;
  readonly town: string;
  readonly lat: number;
  readonly lon: number;
  /** Page de cette église sur un site partagé ; vide : le site entier. */
  readonly page: string;
  /** Vrai : aucune confession n'est connue ailleurs. */
  readonly isWanted: boolean;
  /** Vrai : sa page a été trouvée par son nom, dans l'annuaire du diocèse. Elle doit encore dire sa ville et sa rue. */
  readonly isGuessed: boolean;
};

export type Site = {
  readonly host: string;
  readonly start: string;
  readonly isDiocese: boolean;
  /** Secondes entre deux pages. */
  readonly pause: number;
  readonly places: readonly SitePlace[];
};
