/**
 * Catalogue des règles (ADR 0008, section 3.6) : chaque étape de l'explication nomme une règle par son
 * `RuleId` (`<domaine>.<règle>`, en anglais, minuscules et tirets). Le catalogue en donne un modèle de
 * phrase en français, les règles écrites citées et les lignes de Divinum Officium. Le moteur ne
 * fabrique aucune phrase : la CLI (lot P16) et l'app (phase 3) les rendent.
 *
 * Contenu initial (lot P08) : les branches de l'occurrence et de la préséance de l'ADR 0008,
 * section 5.4. Leurs lignes de `hc` (`web/cgi-bin/horas/horascommon.pl`) ont été lues le 4 décembre
 * 2026 ; quatre phrases (b1, abaissement en Avent et Carême, temporal par défaut, temporal non dépassé)
 * ont été relues dans la copie le 10 décembre 2026 et suivent les conditions de DO (l. 392-394, 464,
 * 478-483, 484-514). Le lot qui porte une branche (P10, P11) relit ses lignes, et précise le modèle de
 * phrase et ses paramètres. `occurrence.laudes-only-heading` (même tableau) attend son lot : ses
 * règles sont renvoyées à la phase 5 (`septemberEmberUnderMatthew`). Chaque lot ajoute
 * ses règles (transferts T1-T17 au lot P09, messe au lot P12…), écrites d'abord dans
 * `docs/calendrier.md` ou `docs/messe.md`.
 *
 * `decisionIds` : décisions du registre que la règle consulte par `applyDecision`. Une étape ne porte
 * une décision que si sa règle la déclare ici (`recordStep` le vérifie). Vide tant que le lot de la
 * règle n'a pas écrit ses points de décision.
 */
import type { RubricDecisionId } from '../rubric-decisions/decision-register.ts';
import type { DoSourceCitation, RubricCitation } from './citations.ts';

/** Une règle du catalogue. */
export type RuleCatalogueEntry = {
  /** Modèle de phrase en français, avec ses paramètres entre accolades (« {temporal} »). */
  readonly summary: string;
  /**
   * Règles écrites citées. Une règle qui n'est pas propre à DO cite le Code (CR) ; seules les exceptions
   * listées par `test/explanation/rule-catalogue.test.ts`, avec leur raison, citent une autre règle
   * écrite seulement (VAR…). Un numéro du Code ne s'ajoute qu'après lecture soumise au propriétaire.
   */
  readonly citations: readonly RubricCitation[];
  readonly doSource: readonly DoSourceCitation[];
  /** Vrai pour une règle propre à DO, sans numéro du Code. */
  readonly isDoOnly: boolean;
  /** Décisions du registre que la règle consulte. */
  readonly decisionIds: readonly RubricDecisionId[];
};

const cr = (...numbers: string[]): RubricCitation[] => numbers.map((number) => ({ source: 'CR', number }));
const hc = (lines: string): DoSourceCitation[] => [{ file: 'hc', lines }];

/** Les règles, par `RuleId`. */
export const RULE_CATALOGUE = {
  'occurrence.c1-sanctoral-under-major-temporal': {
    summary: 'Temporal de rang 6 ou plus, saint en dessous : le saint est ôté.',
    citations: cr('15', '23', '30', '95', '108', '111a'),
    doSource: hc('l. 365'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.c2-pre-1960-octaves': {
    summary: 'Règle des octaves d’avant 1960 (couverte par c1 en 1960).',
    citations: [],
    doSource: hc('l. 366-371'),
    isDoOnly: true,
    decisionIds: [],
  },
  'occurrence.c3-vigil-on-sunday': {
    summary: 'Vigile un dimanche (hors décembre) : la vigile est ôtée.',
    citations: cr('33'),
    doSource: hc('l. 373-375'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.c4-octave-day-outside-christmas': {
    summary: 'Jour « infra octavam » hors de l’octave de Noël : il est ôté.',
    citations: cr('64'),
    doSource: hc('l. 376'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.c5-sanctoral-on-sunday': {
    summary: 'Dimanche : le saint est ôté selon les rangs.',
    citations: cr('15', '16', '33', '111b'),
    doSource: hc('l. 379-381'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.b1-temporal-under-major-feast': {
    summary:
      'Saint de rang 6 ou plus, temporal de rang inférieur à 6 (sauf rangs 2.1, 3.9, 4.9 et dimanche) : le temporal est ôté.',
    citations: cr('26', '108', '111a'),
    doSource: hc('l. 391-395'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.b2-sunday-under-lords-feast': {
    summary: 'Dimanche de rang 5 ou moins sous une fête du Seigneur de rang 5 ou plus : le dimanche est ôté.',
    citations: [...cr('16a', '17', '112b'), { source: 'TAB', place: 'note 1' }],
    doSource: hc('l. 396-400'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.saturday-of-our-lady': {
    summary: 'Samedi où tout est sous le rang 1.4 : office de la Vierge le samedi (C10x), rang 1.3.',
    citations: cr('78'),
    doSource: hc('l. 423-443'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.christmas-octave-sunday': {
    summary: 'Dimanche du 29 au 31 décembre : le saint est remplacé par un fichier vide.',
    citations: cr('69', '108c', '111b', '112c'),
    doSource: hc('l. 457-463'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.advent-lent-lowering': {
    summary:
      'Saint de rang supérieur à 6 en Avent ou de la Septuagésime à Pâques (semaines Adv, Quadp, Quad), sauf la vigile de Noël (12-24) et les fêtes de patron (Patronus) : rang ramené à 6.01.',
    citations: cr('15'),
    doSource: hc('l. 464-468'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.temporal-by-default': {
    summary:
      'Pas de saint, saint de rang 1.1 ou moins, ou office de la Vierge le samedi déjà retenu au temporal : le temporal gagne.',
    citations: [...cr('78'), { source: 'VAR', number: '4-5' }],
    doSource: hc('l. 478-483'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.saint-above-temporal': {
    summary: 'Saint de rang supérieur au temporal : le saint gagne.',
    citations: cr('91'),
    doSource: hc('l. 484-485'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.sunday-yields-to-feast': {
    summary:
      'Dimanche de rang 5 ou moins ; saint de rang 6 ou plus, ou fête du Seigneur de rang 5 ou plus : la fête gagne.',
    citations: cr('16a', '17', '91'),
    doSource: hc('l. 486-493'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.immaculate-on-advent-sunday': {
    summary: 'Immaculée Conception un dimanche de l’Avent : la fête gagne.',
    citations: cr('15'),
    doSource: hc('l. 494-496'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.temporal-not-outranked': {
    summary:
      'Saint de rang inférieur ou égal à celui du temporal, hors des cas précédents : le temporal gagne.',
    citations: cr('91'),
    // Les deux « sinon » qui donnent le temporal : dimanche (l. 497-498), dernier cas (l. 512-514).
    // La comparaison de la l. 484 est stricte : rang égal ou inférieur (seconde relecture de P08).
    doSource: hc('l. 497-498, 512-514'),
    isDoOnly: false,
    decisionIds: [],
  },
  'occurrence.temporal-commemoration': {
    summary: 'Mémoire du temporal sous un saint.',
    citations: cr('26', '111', '112a'),
    doSource: hc('l. 516-548'),
    isDoOnly: false,
    decisionIds: [],
  },
  'commemorations.climit1960': {
    summary: 'Filtre des mémoires du sanctoral (1960).',
    citations: cr('108b', '111a', '111b', '112d'),
    doSource: hc('l. 1993-2018'),
    isDoOnly: false,
    decisionIds: [],
  },
  'precedence.tempora-none': {
    summary: 'Vigile de Noël (12-24, 12-24s) : aucune mémoire.',
    citations: cr('30a'),
    doSource: hc('l. 1790-1793'),
    isDoOnly: false,
    decisionIds: [],
  },
  'precedence.no-sunday-commemoratio': {
    summary: 'Règle « No Sunday commemoratio » : aucune mémoire.',
    citations: [...cr('17b'), { source: 'VAR', number: '24' }],
    doSource: hc('l. 1799-1802'),
    isDoOnly: false,
    decisionIds: [],
  },
  'precedence.lords-feast-pair': {
    summary: 'Fête du Seigneur contre fête du Seigneur.',
    citations: cr('112a'),
    doSource: hc('l. 1808-1813'),
    isDoOnly: false,
    decisionIds: [],
  },
  'precedence.june-28-on-sunday': {
    summary: 'Mémoire du 28 juin un dimanche.',
    citations: cr('33'),
    doSource: hc('l. 1815-1820'),
    isDoOnly: false,
    decisionIds: [],
  },
  'precedence.mass-variants': {
    summary: 'Plusieurs messes : m1 à m3, Quad6-4rm1 et Quad6-4rm2.',
    citations: [],
    doSource: hc('l. 1757-1760'),
    isDoOnly: true,
    decisionIds: [],
  },
  'precedence.epiphany-week-commune': {
    summary:
      'Messe des féries qui suivent le Ier dimanche après l’Épiphanie, avant le 13 janvier : commun Epi1-0a.',
    citations: [{ source: 'VAR', number: '23' }],
    doSource: hc('l. 1766-1777'),
    isDoOnly: false,
    decisionIds: [],
  },
} satisfies Readonly<Record<string, RuleCatalogueEntry>>;

/** Identifiant d'une règle du catalogue. */
export type RuleId = keyof typeof RULE_CATALOGUE;

/** Identifiants des règles, dans l'ordre du catalogue. */
export const RULE_IDS = Object.keys(RULE_CATALOGUE) as RuleId[];

/**
 * Vrai si la chaîne est une règle du catalogue.
 * @param value Chaîne à tester.
 */
export function isRuleId(value: string): value is RuleId {
  return Object.hasOwn(RULE_CATALOGUE, value);
}

/**
 * Entrée du catalogue.
 * @param ruleId Règle.
 */
export function getRuleCatalogueEntry(ruleId: RuleId): RuleCatalogueEntry {
  return RULE_CATALOGUE[ruleId];
}
