/**
 * Types du registre des décisions de rubriques (ADR 0008, section 7.1). Le registre lui-même est dans
 * `decision-register.ts` ; il transcrit `docs/decisions-rubriques.md`, qui seul fait foi.
 *
 * Une décision nomme une question de rubriques que le moteur ne tranche pas. L'option `do` (comportement
 * de Divinum Officium) existe toujours. Le réglage courant suit la politique A du propriétaire
 * (4 décembre 2026) : lecture explicite du Code appliquée à titre provisoire (`provisional`), sinon `do`
 * avec une question ouverte (`pending`) ; `decided` quand le propriétaire a répondu sur ce point.
 */
import type { DoSourceCitation, RubricCitation } from '../explanation/citations.ts';

/**
 * Sorte d'une décision :
 * - `disagreement` : DO et une lecture des rubriques divergent (au moins deux options en phase 2) ;
 * - `confirmation` : DO semble suivre la règle ; le propriétaire confirme (une option) ;
 * - `display` : choix d'affichage ;
 * - `latent` : désaccord possible, sans cas en 2020-2050.
 */
export type RubricDecisionKind = 'disagreement' | 'confirmation' | 'display' | 'latent';

/** Phase où la décision reçoit son point de décision. */
export type RubricDecisionPhase = 2 | 3 | 5 | 'out-of-phase' | 'local';

/** Groupe de la décision (sections du registre). */
export type RubricDecisionGroup =
  | 'calendar'
  | 'commemorations'
  | 'mass'
  | 'color'
  | 'text'
  | 'office-phase-5'
  | 'display-phase-3'
  | 'out-of-phase'
  | 'local';

/**
 * Ensemble de jours de 2020-2050 (dates « AAAA-MM-JJ ») :
 * - `dates` : liste complète ;
 * - `examples` : échantillon (pour `appliesOn` seulement) ;
 * - `measured` : nombre attendu, noté par la comparaison (`null` : « à mesurer »).
 */
export type DaySet =
  | { readonly kind: 'dates'; readonly dates: readonly string[]; readonly note?: string }
  | { readonly kind: 'examples'; readonly dates: readonly string[]; readonly note?: string }
  | { readonly kind: 'measured'; readonly expectedCount: number | null; readonly note?: string };

/**
 * Exemple d'une décision, pour les tests avec la base (ADR 0008, section 7.4) : une vraie date, la clé
 * comparée, l'issue décrite de chaque option ; l'issue de l'option `do` est celle de l'oracle, mesurée
 * à la date notée. Non rempli : les exemples sont écrits dans les tests avec la base
 * (`packages/liturgy-cli/test-content/rubric-decisions.test.ts`, lot P15), une fois par option.
 */
export type DecisionExample = {
  readonly date: string;
  /** Clé de la comparaison, sans la date : « horas|winner », « missa:1|credo ». */
  readonly key: string;
  readonly outcomes: Readonly<Record<string, string>>;
  /** Date de la mesure de l'issue `do` par l'oracle. */
  readonly measuredOn: string;
};

/** Une option : libellé français et règles citées. */
export type RubricDecisionOption = {
  readonly label: string;
  readonly rules: readonly RubricCitation[];
};

/**
 * État d'une décision :
 * - `pending` : lecture non explicite ; réglage `do`, question ouverte au propriétaire ;
 * - `provisional` : lecture explicite appliquée (option = `writtenRubricsOption`), à valider ;
 * - `decided` : le propriétaire a répondu sur ce point (validé ou choisi), à la date notée.
 */
export type RubricDecisionStatus =
  | { readonly state: 'pending' }
  | { readonly state: 'provisional'; readonly option: string }
  | { readonly state: 'decided'; readonly option: string; readonly decidedOn: string; readonly note: string };

/** Une entrée du registre (ADR 0008, section 7.1). */
export type RubricDecision = {
  /** Identifiant, en camelCase anglais. */
  readonly id: string;
  readonly kind: RubricDecisionKind;
  readonly phase: RubricDecisionPhase;
  readonly group: RubricDecisionGroup;
  /** Question posée, en français. */
  readonly question: string;
  /** Règles citées par l'entrée (champ « Règles citées » du registre). */
  readonly rules: readonly RubricCitation[];
  /** Options, dans l'ordre du registre ; `do` toujours présente. */
  readonly options: Readonly<Record<string, RubricDecisionOption>>;
  readonly doOption: 'do';
  /** Lecture des règles écrites, paraphrasée. */
  readonly readingOfRubrics: string;
  /**
   * Vrai si la règle écrite tranche seule la question posée : explicite sur le principe, sans autre
   * lecture possible de ce principe ni « à relire ». Un détail d'application peut rester ouvert, posé
   * dans les notes du registre (`papalCoronationAnniversary`, `missionSundayCollect`,
   * `commemorationOrder`).
   */
  readonly readingIsExplicit: boolean;
  /** Lecture proposée, à valider. Non nulle si et seulement si `readingIsExplicit`. */
  readonly writtenRubricsOption: string | null;
  readonly doSource: readonly DoSourceCitation[];
  /** Jours où la règle joue (informatif ; jamais contrôlé par la comparaison). */
  readonly appliesOn: DaySet;
  /**
   * Jours où les options divergent. `null` : une seule option (confirmation, affichage sans choix), ou
   * entrée hors de la phase 2 (pas de point de décision avant sa phase).
   */
  readonly disagreesOn: Exclude<DaySet, { readonly kind: 'examples' }> | null;
  readonly examples: readonly DecisionExample[];
  readonly status: RubricDecisionStatus;
};

/**
 * Trace d'un point de décision (ADR 0008, section 7.3) : option prise, issue décrite de chaque option,
 * et si les options divergent ici. La comparaison s'en sert pour attribuer un écart avec DO à sa
 * décision quand l'issue de l'option prise diffère de celle de `do` (section 7.5) ; l'explication,
 * pour montrer l'autre issue. `applyDecision` la gèle.
 */
export type AppliedDecision = {
  readonly decisionId: string;
  readonly option: string;
  readonly isDoOption: boolean;
  /** Vrai si l'option vient de `overrides` (`--rubric id=option`), faux si elle vient de la politique. */
  readonly isOverride: boolean;
  /** Issue décrite de chaque option, dans l'ordre du registre. */
  readonly outcomes: Readonly<Record<string, string>>;
  /** Vrai si deux options au moins ont des issues décrites différentes. */
  readonly optionsDisagree: boolean;
};
