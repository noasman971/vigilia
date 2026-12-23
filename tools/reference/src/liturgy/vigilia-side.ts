/**
 * Côté Vigilia de la comparaison liturgique (ADR 0008, sections 7.5 et 8.3).
 *
 * Le comparateur ne dépend pas du moteur : il passe par cette interface. Chaque lot du moteur remplit
 * les clés qu'il calcule (P07 `temporal`, P10 gagnant et classe, P11 commémoraisons, P12 messe, P13
 * propres, P14 couleur) et les active dans `comparedKeys`. Chaque clé est facultative : une clé non
 * active n'est pas demandée, et elle est comptée « non comparée ».
 *
 * Les réglages (politique et options imposées) sont passés à chaque appel : la comparaison fait deux
 * passes, `divinum-officium` (fidélité) puis `current` (réglages).
 */
import {
  MASS_KEYS,
  OFFICE_KEYS,
  PROPER_SECTIONS,
  describeUnitKey,
  isOrdinaryFamily,
  isProperFamily,
  isTextFamily,
  type ComparableValue,
  type KeyFamily,
  type MassKey,
  type OfficeKey,
  type ProperSection,
} from './comparable-day.ts';
import { ORDINARY_KEYS, normalizeOrdinary, type OrdinaryTexts } from './compare-ordinary.ts';
import { normalizeProperText } from './normalize-liturgy.ts';

/** Politiques de rubriques (ADR 0008, section 7.2). */
export const RUBRIC_POLICIES = ['divinum-officium', 'written-rubrics', 'current'] as const;

/** Politique de rubriques. */
export type RubricPolicyId = (typeof RUBRIC_POLICIES)[number];

/** Réglages d'une passe : politique, et options imposées par décision (`--decision id=option`). */
export type VigiliaSettings = {
  policy: RubricPolicyId;
  overrides: Readonly<Record<string, string>>;
};

/**
 * Trace d'un point de décision (`AppliedDecision` du moteur, ADR 0008, section 7.3, qui s'y passe
 * telle quelle) : option prise, issue décrite de chaque option, et si les options divergent ce jour-là.
 * Un écart de la passe des réglages est attribué à la décision quand l'issue de l'option prise diffère
 * de celle de `do` (`decision-disagreements.ts`) ; `optionsDisagree` compte les jours de désaccord.
 */
export type AppliedDecisionTrace = {
  readonly decisionId: string;
  readonly option: string;
  readonly outcomes: Readonly<Record<string, string>>;
  readonly optionsDisagree: boolean;
};

/** Office d'une date selon Vigilia : clés calculées, et décisions consultées. */
export type VigiliaOffice = {
  keys: Partial<Record<OfficeKey, ComparableValue>>;
  appliedDecisions: readonly AppliedDecisionTrace[];
};

/** Une messe d'une date selon Vigilia. */
export type VigiliaMass = {
  massNumber: number;
  keys: Partial<Record<MassKey, ComparableValue>>;
  appliedDecisions: readonly AppliedDecisionTrace[];
};

/** Textes des propres d'une messe, avant affichage (`null` : section que l'Ordo n'affiche pas). */
export type VigiliaProperTexts = Partial<Record<ProperSection, string | null>>;

/**
 * Propres d'une messe selon Vigilia : textes, et décisions consultées par la composition seule (celles
 * du plan sont dans `VigiliaMass`). Depuis la relecture de P13, second tour : la composition décide les
 * mémoires de la secrète et de la postcommunion (`secretPostcommunionCommemorations`).
 */
export type VigiliaComposedMass = {
  texts: VigiliaProperTexts;
  appliedDecisions: readonly AppliedDecisionTrace[];
};

/**
 * Ordinaire d'une messe selon Vigilia : script et appels de l'assemblage, texte des morceaux que l'app
 * montre mis bout à bout, et décisions consultées par la composition (celles des propres comprises).
 */
export type VigiliaOrdinary = {
  texts: OrdinaryTexts;
  appliedDecisions: readonly AppliedDecisionTrace[];
};

/** Ce que le comparateur demande au moteur. */
export type VigiliaSide = {
  /** Nom affiché dans les rapports. */
  description: string;
  /** Office d'une date (`computeDay`). */
  computeDay(date: string, settings: VigiliaSettings): VigiliaOffice;
  /** Messes d'une date (`planMass`), sans les textes : le moteur en calcule le nombre (lot P12). */
  planMass(date: string, settings: VigiliaSettings): readonly VigiliaMass[];
  /** Propres d'une messe (`composeMass`) : textes et décisions de la composition. */
  composeMass(date: string, massNumber: number, settings: VigiliaSettings): VigiliaComposedMass;
  /** Ordinaire d'une messe (`composeOrdinary`) ; demandé si une clé `missa.ordinary.*` est active. */
  composeOrdinary(date: string, massNumber: number, settings: VigiliaSettings): VigiliaOrdinary;
};

/**
 * Adaptateur d'amorçage (lot P02) : le moteur ne calcule encore rien. Aucune clé, aucune messe, aucun
 * texte ; aucune décision.
 */
export function createBootstrapVigiliaSide(): VigiliaSide {
  return {
    description: 'amorçage (aucune clé calculée, lot P02)',
    computeDay: () => ({ keys: {}, appliedDecisions: [] }),
    planMass: () => [],
    composeMass: () => ({ texts: {}, appliedDecisions: [] }),
    composeOrdinary: () => ({ texts: { script: '', calls: new Map(), text: '' }, appliedDecisions: [] }),
  };
}

/** Valeur d'un côté pour une unité, avec sa famille. */
export type UnitValue = { family: KeyFamily; value: ComparableValue };

/** Valeurs d'un côté pour une date : unité → valeur, pour les familles actives seulement. */
export type SideValues = Map<string, UnitValue>;

/** Valeurs de Vigilia d'une date, et toutes les décisions consultées pour les calculer. */
export type VigiliaDayValues = { values: SideValues; appliedDecisions: AppliedDecisionTrace[] };

/**
 * Valeur d'une clé active rendue par le moteur.
 * @throws Error si le moteur ne la rend pas : une clé active doit être calculée (contrat de l'adaptateur).
 */
function readActiveValue(
  keys: Partial<Record<string, ComparableValue>>,
  key: string,
  unit: string,
): ComparableValue {
  const value = keys[key];
  if (value === undefined) {
    throw new Error(
      `Côté Vigilia : clé active non calculée (${unit}). Retire-la de comparedKeys ou calcule-la.`,
    );
  }
  return value;
}

/** Vrai si une clé active, hors des textes, est dans ce domaine. */
function hasActiveKey(active: ReadonlySet<KeyFamily>, prefix: string): boolean {
  return [...active].some((family) => family.startsWith(prefix) && !isTextFamily(family));
}

function collectOffice(
  side: VigiliaSide,
  date: string,
  settings: VigiliaSettings,
  active: ReadonlySet<KeyFamily>,
  result: VigiliaDayValues,
): void {
  const office = side.computeDay(date, settings);
  result.appliedDecisions.push(...office.appliedDecisions);
  for (const key of OFFICE_KEYS) {
    const family: KeyFamily = `horas.${key}`;
    if (!active.has(family)) continue;
    const unit = describeUnitKey({ date, domain: 'horas', massNumber: null }, family);
    result.values.set(unit, { family, value: readActiveValue(office.keys, key, unit) });
  }
}

function collectMassKeys(
  mass: VigiliaMass,
  date: string,
  active: ReadonlySet<KeyFamily>,
  values: SideValues,
): void {
  for (const key of MASS_KEYS) {
    const family: KeyFamily = `missa.${key}`;
    if (!active.has(family)) continue;
    const unit = describeUnitKey({ date, domain: 'missa', massNumber: mass.massNumber }, family);
    values.set(unit, { family, value: readActiveValue(mass.keys, key, unit) });
  }
}

function collectPropers(
  side: VigiliaSide,
  date: string,
  massNumber: number,
  settings: VigiliaSettings,
  active: ReadonlySet<KeyFamily>,
  result: VigiliaDayValues,
): void {
  const { texts, appliedDecisions } = side.composeMass(date, massNumber, settings);
  result.appliedDecisions.push(...appliedDecisions);
  for (const section of PROPER_SECTIONS) {
    const family: KeyFamily = `missa.propers.${section}`;
    if (!active.has(family)) continue;
    const unit = describeUnitKey({ date, domain: 'missa', massNumber }, family);
    const text = readActiveValue(texts, section, unit);
    result.values.set(unit, {
      family,
      value: typeof text === 'string' ? normalizeProperText(section, text) : null,
    });
  }
}

function collectOrdinary(
  side: VigiliaSide,
  date: string,
  massNumber: number,
  settings: VigiliaSettings,
  active: ReadonlySet<KeyFamily>,
  result: VigiliaDayValues,
): void {
  const { texts, appliedDecisions } = side.composeOrdinary(date, massNumber, settings);
  result.appliedDecisions.push(...appliedDecisions);
  const ordinary = normalizeOrdinary(texts);
  for (const key of ORDINARY_KEYS) {
    const family: KeyFamily = `missa.ordinary.${key}`;
    if (!active.has(family)) continue;
    const unit = describeUnitKey({ date, domain: 'missa', massNumber }, family);
    result.values.set(unit, { family, value: ordinary[key] });
  }
}

/**
 * Valeurs de Vigilia d'une date, pour les familles actives. Le moteur n'est appelé que pour ce qui est
 * actif : rien quand `comparedKeys` est vide.
 * @param side Côté Vigilia.
 * @param date Date « AAAA-MM-JJ ».
 * @param settings Réglages de la passe.
 * @param active Familles actives.
 * @throws Error si une clé active n'est pas rendue.
 */
export function collectVigiliaValues(
  side: VigiliaSide,
  date: string,
  settings: VigiliaSettings,
  active: ReadonlySet<KeyFamily>,
): VigiliaDayValues {
  const result: VigiliaDayValues = { values: new Map(), appliedDecisions: [] };
  if (active.size === 0) return result;
  if (hasActiveKey(active, 'horas.')) collectOffice(side, date, settings, active, result);
  const needsPropers = [...active].some(isProperFamily);
  const needsOrdinary = [...active].some(isOrdinaryFamily);
  if (!hasActiveKey(active, 'missa.') && !needsPropers && !needsOrdinary) return result;
  for (const mass of side.planMass(date, settings)) {
    result.appliedDecisions.push(...mass.appliedDecisions);
    collectMassKeys(mass, date, active, result.values);
    if (needsPropers) collectPropers(side, date, mass.massNumber, settings, active, result);
    if (needsOrdinary) collectOrdinary(side, date, mass.massNumber, settings, active, result);
  }
  return result;
}
