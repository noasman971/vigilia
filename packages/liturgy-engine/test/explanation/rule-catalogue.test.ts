// Catalogue des règles (ADR 0008, sections 3.6 et 7.4) : chaque règle non propre à DO cite le Code (sauf
// les exceptions listées ici) ; chaque décision consultée est au registre ; chaque point de décision écrit
// est déclaré.
import { describe, expect, it } from 'vitest';
import {
  formatDoSourceCitation,
  formatRubricCitation,
  RUBRIC_SOURCES,
} from '../../src/explanation/citations.ts';
import {
  getRuleCatalogueEntry,
  isRuleId,
  RULE_CATALOGUE,
  RULE_IDS,
  type RuleCatalogueEntry,
} from '../../src/explanation/rule-catalogue.ts';
import { hasDecisionPoint } from '../../src/rubric-decisions/decision-points-pending.ts';
import { isRubricDecisionId, RUBRIC_DECISION_IDS } from '../../src/rubric-decisions/decision-register.ts';

const ENTRIES = Object.entries(RULE_CATALOGUE) as [string, RuleCatalogueEntry][];

/**
 * Règles non propres à DO qui ne citent pas le Code (ADR 0008, section 3.6), avec leur raison. Elles
 * citent une autre règle écrite. Un numéro du Code ne s'ajoute qu'après lecture soumise au propriétaire.
 */
const RULES_WITHOUT_CODE_CITATION: Readonly<Record<string, string>> = {
  'precedence.epiphany-week-commune':
    'VAR n. 23 seul (féries du 7 au 12 janvier), comme le tableau de l’ADR 0008, section 5.4',
  'calendar.leap-year-sanctoral-key':
    'CAL (février) et TAB (année bissextile) seuls, comme la décision leapYearFeasts du registre',
  'mass.ordinary-prayer-for-peace':
    'OM seul : une rubrique de l’Ordo l’omet aux défunts, le Code n’en parle pas',
};

const citesCode = (entry: RuleCatalogueEntry) => entry.citations.some((citation) => citation.source === 'CR');

describe('catalogue des règles', () => {
  it('RuleId : <domaine>.<règle>, en minuscules et tirets', () => {
    expect(RULE_IDS.length).toBeGreaterThan(0);
    for (const ruleId of RULE_IDS) expect(ruleId).toMatch(/^[a-z][a-z0-9]*\.[a-z0-9]+(?:-[a-z0-9]+)*$/u);
    expect(isRuleId('occurrence.saint-above-temporal')).toBe(true);
    expect(isRuleId('occurrence.inventa')).toBe(false);
  });

  it('chaque règle non propre à DO cite le Code, sauf les exceptions listées ; aucune règle propre à DO ne le cite', () => {
    for (const [ruleId, entry] of ENTRIES) {
      const isException = Object.hasOwn(RULES_WITHOUT_CODE_CITATION, ruleId);
      expect(citesCode(entry), ruleId).toBe(!entry.isDoOnly && !isException);
      if (isException) expect(entry.citations.length, ruleId).toBeGreaterThan(0);
    }
    for (const ruleId of Object.keys(RULES_WITHOUT_CODE_CITATION)) {
      expect(isRuleId(ruleId), ruleId).toBe(true);
      expect(RULE_CATALOGUE[ruleId as keyof typeof RULE_CATALOGUE].isDoOnly, ruleId).toBe(false);
    }
  });

  it('citations connues ; chaque règle cite ses lignes de DO ; phrase terminée par un point', () => {
    for (const [ruleId, entry] of ENTRIES) {
      for (const citation of entry.citations) expect(RUBRIC_SOURCES, ruleId).toContain(citation.source);
      expect(entry.doSource.length, ruleId).toBeGreaterThan(0);
      expect(entry.summary, ruleId).toMatch(/\.$/u);
    }
  });

  it('chaque décision consultée par une règle est au registre, une fois', () => {
    for (const [ruleId, entry] of ENTRIES) {
      expect(new Set(entry.decisionIds).size, ruleId).toBe(entry.decisionIds.length);
      for (const id of entry.decisionIds) expect(isRubricDecisionId(id), `${ruleId} → ${id}`).toBe(true);
    }
  });

  it('chaque point de décision écrit est déclaré par au moins une règle', () => {
    const declared = new Set(ENTRIES.flatMap(([, entry]) => entry.decisionIds));
    const missing = RUBRIC_DECISION_IDS.filter((id) => hasDecisionPoint(id) && !declared.has(id));
    expect(missing).toEqual([]);
  });

  it('citations rendues comme dans le registre', () => {
    const entry = getRuleCatalogueEntry('occurrence.b2-sunday-under-lords-feast');
    expect(entry.citations.map(formatRubricCitation)).toEqual([
      'CR n. 16a',
      'CR n. 17',
      'CR n. 112b',
      'TAB, note 1',
    ]);
    expect(entry.doSource.map(formatDoSourceCitation)).toEqual(['`hc` l. 396-400']);
    expect(formatDoSourceCitation({ file: 'SS', lines: 'conditions (vero, sequitur)' })).toBe(
      '`SS`, conditions (vero, sequitur)',
    );
    expect(formatDoSourceCitation({ file: 'hc', lines: '' })).toBe('`hc`');
  });
});
