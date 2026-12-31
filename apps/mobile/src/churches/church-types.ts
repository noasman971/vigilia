/** Église où l'on confesse, et les textes de la bibliothèque qui les donnent. */

/**
 * Relevé d'où vient une église : à la main (`m`), Confessio (`c`), LocalMass (`l`), Ember (`e`), Ember sans heure fixe
 * (`i`), OpenStreetMap (`o`, lieux de la messe traditionnelle), site de la paroisse (`p`). Jamais fondus en un seul : chaque licence reste avec les siens.
 */
export type ChurchSource = 'm' | 'c' | 'p' | 'l' | 'e' | 'i' | 'o';

/** Communauté qui célèbre la messe traditionnelle. La FSSPX n'y est pas : `excluded-places.ts`. */
export type Community = 'FSSP' | 'ICRSP' | 'IBP';

/** Règle d'horaire d'un annuaire : jours (masque, dimanche = 1), début et fin en minutes, rang dans le mois, mois, note, dates. */
export type HourRule = readonly [
  days: number,
  start: number,
  end: number,
  rank?: number,
  months?: number,
  note?: string,
  from?: string,
  until?: string,
  only?: string,
  absences?: readonly (readonly [string, string])[],
];

/** Confession à venir : dans combien de jours, début, fin (0 : inconnue), précision. En minutes. */
export type Slot = readonly [day: number, start: number, end: number, note?: string];

export type Place = { readonly name: string; readonly lat: number; readonly lon: number };

export type Church = {
  readonly id: string;
  readonly source: ChurchSource;
  readonly name: string;
  readonly address: string;
  readonly postcode?: string;
  readonly town: string;
  readonly region?: string;
  readonly country?: string;
  readonly lat: number;
  readonly lon: number;
  readonly timeZone: string;
  readonly url: string;
  /** Vrai : la messe traditionnelle y est connue. */
  readonly isTraditional: boolean;
  /** Absente : aucun relevé ne la nomme. */
  readonly community?: Community;
  /** Date de vérification de l'annuaire ; vide : inconnue. Pour `p` : dernier jour où le site le disait. */
  readonly verified?: string;
  /** Vrai : heures corrigées après un signalement, ce jour-là. */
  readonly isCorrected?: boolean;
  /** Page de l'église dans son annuaire. */
  readonly page?: string;
  /** Mots de l'annuaire, sans heure fixe. */
  readonly indication?: string;
  readonly note?: string;
  /** Heures de chaque jour de la semaine, relevées à la main. */
  readonly week?: Readonly<Record<string, readonly (readonly [number, number])[]>>;
  readonly rules?: readonly HourRule[];
  /** Dates relevées : jours depuis le relevé, début, fin, à la suite. */
  readonly dates?: readonly number[];
  /** Phrases du site de la paroisse. */
  readonly sentences?: readonly string[];
};

/** Morceau du monde d'un annuaire : `z` les fuseaux, `e` les églises. */
export type ChurchTile = {
  readonly z: readonly string[];
  readonly e: readonly (readonly [
    name: string,
    address: string,
    town: string,
    region: string,
    country: string,
    lat: number,
    lon: number,
    zone: number,
    page: string,
    verified: string,
    traditional: number,
    url: string,
    rules: readonly HourRule[],
    indication?: string,
  ])[];
};

export type Box = readonly [south: number, west: number, north: number, east: number];
/** Cadre de chaque morceau, puis tous les points, dans l'ordre des morceaux. */
export type TileIndex = { readonly b: readonly Box[]; readonly p: string };

export type ChurchIndex = {
  /** Morceaux de chaque annuaire ; absent : sa source n'est pas dans la bibliothèque. */
  readonly l?: TileIndex;
  readonly e?: TileIndex;
  readonly i?: TileIndex;
  /** Églises de `e` et de `l` qu'un autre annuaire a déjà. */
  readonly d?: { readonly l?: readonly number[]; readonly e?: readonly number[] };
};

export type ConfessioDocument = {
  /** Jour du relevé : les dates se comptent depuis lui. */
  readonly le: string;
  /** Moment du relevé ; l'app demande ce qui a changé après lui. Absent : relevé ancien, sans mise à jour. */
  readonly depuis?: string;
  readonly x: readonly string[];
  /** Sites des paroisses ; une mise à jour remplace tout un site. */
  readonly s?: readonly string[];
  readonly e: readonly (readonly [
    name: string,
    address: string,
    postcode: string,
    town: string,
    lat: number,
    lon: number,
    url: string,
    id: string,
    sentences: readonly number[],
    dates: readonly number[],
    /** Rang dans `s`. */
    site?: number,
  ])[];
};

/** Morceau de France : les églises de Confessio sans horaire au jour du relevé. */
export type QuietTile = {
  /** Adresses des sites. */
  readonly u: readonly string[];
  readonly e: readonly (readonly [
    id: string,
    name: string,
    address: string,
    postcode: string,
    town: string,
    lat: number,
    lon: number,
    site: number,
  ])[];
};

/** Lieux de la messe traditionnelle, d'OpenStreetMap. */
export type TraditionalDocument = {
  readonly le: string;
  /** Points des lieux de la FSSPX et de ses amis, sans nom : ils servent à les écarter des autres relevés. */
  readonly f?: readonly (readonly [lat: number, lon: number])[];
  readonly x: readonly string[];
  readonly e: readonly (readonly [
    name: string,
    address: string,
    postcode: string,
    town: string,
    country: string,
    lat: number,
    lon: number,
    url: string,
    /** « node/123 ». */
    id: string,
    /** Vide dans un relevé d'avant le 28 décembre 2026 : ce lieu ne se montre pas. */
    community: Community | '',
    /** Offices annoncés. */
    sentences: readonly number[],
  ])[];
};

export type HandDocument = {
  readonly churches: readonly {
    readonly id: string;
    readonly n: string;
    readonly a: string;
    readonly lat: number;
    readonly lon: number;
    readonly rit?: number;
    readonly url: string;
    readonly note: string;
    readonly h: Church['week'];
  }[];
  /** Quartiers de Montréal. */
  readonly places: readonly (readonly [string, number, number])[];
  /** Nom français d'un pays, par code. */
  readonly countries: Readonly<Record<string, string>>;
  /** Villes sans église relevée, d'où l'on peut partir. */
  readonly towns: readonly (readonly [string, number, number])[];
  /** Nom français d'une ville, et le nom sous lequel elle est rangée. */
  readonly frenchNames: Readonly<Record<string, string>>;
};
