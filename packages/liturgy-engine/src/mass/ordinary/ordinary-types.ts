/**
 * Types de l'ordinaire composé au fil (phase 3 ; `docs/messe.md`, « Ordinaire de la messe ») : la messe
 * entière, dans l'ordre où elle se dit, en parties, paragraphes et morceaux. Chaque morceau garde le texte
 * de la base tel quel, marques comprises (« ! », « v. », « + », « _ », « wait5 ») : le rendu est l'affaire de
 * l'app (`@vigilia/text-markup`). Une omission est notée à sa place, avec sa raison.
 */
import type { FileId } from '@vigilia/content-schema';
import type { CivilDate } from '../../dates/civil-date.ts';
import type { TextSource } from '../../text/text-resolution.ts';
import type { MassExplanation } from '../mass-plan.ts';

/**
 * Parties de la messe, dans l'ordre du fil. `incensation` : encensement d'avant l'introït (messe
 * solennelle) ; celui de l'offertoire est un paragraphe titré de `offertory`.
 */
export const MASS_PART_KEYS = [
  'prelude',
  'foot-of-the-altar',
  'incensation',
  'introit',
  'kyrie',
  'gloria',
  'collect',
  'epistle',
  'gradual',
  'gospel',
  'creed',
  'offertory',
  'secret',
  'preface',
  'canon',
  'communion-preparation',
  'communion',
  'postcommunion',
  'conclusion',
  'last-gospel',
  'leonine-prayers',
  'post-missam',
] as const;

/** Partie de la messe. */
export type MassPartKey = (typeof MASS_PART_KEYS)[number];

/** Texte commun à toute messe, ou propre au jour (dix propres, inserts propres du canon, parties ajoutées). */
export type MassTextNature = 'ordinary' | 'proper';

/**
 * Texte lu pour un morceau. `lines` : lignes lues dans la section, comptées depuis 1 (Ordo, `[IteMissa]`),
 * ou `null` : la section entière, ou une part que le moteur ne compte pas.
 */
export type PieceSource = TextSource & { readonly lines: readonly [first: number, last: number] | null };

/** Morceau de texte. */
export type MassTextPiece = {
  readonly kind: 'text';
  readonly nature: MassTextNature;
  /** Une ou plusieurs lignes de la base, jamais réécrites ; seuls « N.p » et « N.b » sont remplacés. */
  readonly text: string;
  /** Jeton qui l'a donné (« $Per Dominum », « &collect »), ou `null` : ligne de l'Ordo ou partie ajoutée. */
  readonly token: string | null;
  /**
   * Sens de « (…) » dans ce texte. `rubric` : rubrique (Ordo, prières, inserts du canon, parties ajoutées).
   * `said` : parenthèse dite, le moteur a déjà mis les rubriques entre `<<…>>` (sections de `composeMass`).
   */
  readonly parentheses: 'said' | 'rubric';
  /**
   * Textes lus. Pour un morceau de propre (`&collect`…), ce sont ceux de **toute la section** composée
   * (`ComposedSection.sources`), pas du seul morceau : nom du saint (`[Name]`) et oraisons des mémoires compris.
   * Ne pas les montrer comme l'origine de ce morceau.
   */
  readonly sources: readonly PieceSource[];
  /**
   * Vrai : la phrase du morceau précédent continue ici (Communicantes, Hanc igitur). DO la joint aussi, sauf
   * la fin du Hanc igitur les jours sans insert : il y garde un retour à la ligne, au milieu de la phrase.
   */
  readonly isJoined: boolean;
};

/** Ce qui est omis. `part` : la partie entière. */
export type OmittedItem =
  | 'part'
  | 'psalm-42'
  | 'gloria-patri'
  | 'dominus-vobiscum'
  | 'gospel-dialogue'
  | 'prayer-for-peace'
  | 'kiss-of-peace'
  | 'communion-of-the-faithful'
  | 'blessing';

/**
 * Raison d'une omission.
 *
 * - `plan` : Gloria, Credo ou dernier Évangile omis par le plan, dont l'explication donne la règle ;
 * - `rule` : ligne de la [Rule] du formulaire (« omit incipit », « no Benedictio ») ;
 * - `requiem`, `passiontide` : messe des défunts ; messe du temps de la Passion ;
 * - `passion-gospel` : l'Évangile est le récit de la Passion (règle « Passio ») ;
 * - `ember-lessons` : des leçons précèdent la collecte (règle « LectioL »). Pas seulement aux Quatre-Temps,
 *   malgré le nom : aussi le mercredi de la 4e semaine de Carême et le mercredi saint (CR n. 467) ;
 * - `low-mass`, `solemn-mass` : forme de la messe ;
 * - `linked-text` : Divinum Officium montre un lien, pas un texte (`Ordo/Communio`).
 */
export type OmissionReason =
  | 'plan'
  | 'rule'
  | 'requiem'
  | 'passiontide'
  | 'passion-gospel'
  | 'ember-lessons'
  | 'low-mass'
  | 'solemn-mass'
  | 'linked-text';

/** Omission, notée à sa place. */
export type MassOmission = {
  readonly kind: 'omission';
  readonly item: OmittedItem;
  readonly reason: OmissionReason;
  /**
   * Numéros du Code (« 425a »), à vérifier. Vide si l'explication du plan les donne (raison `plan`), ou si
   * l'omission vient d'une rubrique de l'Ordo ou de DO seul.
   */
  readonly codeNumbers: readonly string[];
};

/** Paragraphe : ce qui est entre deux lignes vides de l'Ordo. */
export type MassBlock = {
  /** Titre de l'Ordo au milieu d'une partie (« Incensatio » à l'offertoire), ou `null`. */
  readonly title: string | null;
  readonly items: readonly (MassTextPiece | MassOmission)[];
};

/** Partie de la messe. */
export type MassPart = {
  readonly key: MassPartKey;
  /** Titre latin de l'Ordo (« Incipit », « Allelúja. »), ou `null` (dernier Évangile, parties ajoutées). */
  readonly title: string | null;
  /** Nature de ses morceaux. */
  readonly nature: MassTextNature | 'mixed';
  /** Vide si la partie est omise. */
  readonly blocks: readonly MassBlock[];
  /** Partie entière omise, avec sa raison ; `null` si elle est dite. */
  readonly omission: MassOmission | null;
};

/** Messe entière, au fil. */
export type ComposedOrdinary = {
  readonly date: CivilDate;
  readonly massNumber: number;
  /** Formulaire (`Sancti/12-25m2`), ou `null`. */
  readonly file: FileId | null;
  /** Messe « Full text » (vendredi et samedi saints) : `prelude` seule. */
  readonly isFullText: boolean;
  /** Dans l'ordre du fil. */
  readonly parts: readonly MassPart[];
  /** Étapes et décisions de la composition : propres (`composeMass`), puis ordinaire. */
  readonly explanation: MassExplanation;
};
