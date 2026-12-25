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
import { CONCURRENCE_RULES } from '../../src/explanation/rule-catalogue-office-concurrence.ts';
import { LAUDS_AND_VESPERS_RULES } from '../../src/explanation/rule-catalogue-office-lauds-vespers.ts';
import { MATINS_RULES } from '../../src/explanation/rule-catalogue-office-matins.ts';
import { MINOR_HOUR_RULES } from '../../src/explanation/rule-catalogue-office-minor-hours.ts';
import { OFFICE_ORATION_RULES } from '../../src/explanation/rule-catalogue-office-orations.ts';
import { PRIME_RULES } from '../../src/explanation/rule-catalogue-office-prime.ts';
import { PSALMODY_RULES } from '../../src/explanation/rule-catalogue-office-psalmody.ts';
import { SPECIAL_DAY_RULES } from '../../src/explanation/rule-catalogue-office-special-days.ts';
import { HOUR_STRUCTURE_RULES } from '../../src/explanation/rule-catalogue-office-structure.ts';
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
  'concurrence.all-souls-on-saturday':
    'VAR n. 58 seul (2 novembre un samedi), comme docs/office.md, section 3.2',
  'concurrence.eve-of-all-souls':
    'VAR n. 58 seul (Vêpres des défunts passées au jour même), comme docs/office.md, section 3.2',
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

  it('mémoire ordinaire écartée des Vêpres : la fin du n. 108 seule, jamais les n. 111a ou 111b, qui comptent les mémoires', () => {
    // 1 179 soirs de 2020-2050, chacun d'un saint en mémoire ordinaire (relecture du lot L7).
    for (const ruleId of ['day-memory-without-vespers', 'low-rank-ends-before-vespers'] as const) {
      const { citations } = getRuleCatalogueEntry(`concurrence.${ruleId}`);
      expect(citations.map(formatRubricCitation), ruleId).toEqual(['CR n. 108']);
    }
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

describe('catalogues de l’office : un fichier par lot, ou par suite de lots', () => {
  // ADR 0010, sections 3.5 et 5.4 : deux lots parallèles n'écrivent jamais le même fichier. Lots qui se
  // suivent dans un même fichier : L6 puis L7, L12 puis L13, L15 puis L16.
  const OFFICE_CATALOGUES: readonly {
    readonly lots: string;
    readonly prefixes: readonly string[];
    readonly rules: Readonly<Record<string, RuleCatalogueEntry>>;
  }[] = [
    { lots: 'L5', prefixes: ['psalmody'], rules: PSALMODY_RULES },
    { lots: 'L6, L7', prefixes: ['concurrence'], rules: CONCURRENCE_RULES },
    { lots: 'L8', prefixes: ['hour'], rules: HOUR_STRUCTURE_RULES },
    { lots: 'L9', prefixes: ['minorhour', 'compline'], rules: MINOR_HOUR_RULES },
    { lots: 'L10', prefixes: ['lauds', 'vespers'], rules: LAUDS_AND_VESPERS_RULES },
    { lots: 'L11', prefixes: ['oration'], rules: OFFICE_ORATION_RULES },
    { lots: 'L12, L13', prefixes: ['matins'], rules: MATINS_RULES },
    { lots: 'L14', prefixes: ['prime'], rules: PRIME_RULES },
    { lots: 'L15, L16', prefixes: ['specialday', 'littleoffice'], rules: SPECIAL_DAY_RULES },
  ];
  const prefixOf = (ruleId: string) => ruleId.slice(0, ruleId.indexOf('.'));

  it('chaque préfixe et chaque fichier n’ont qu’un propriétaire', () => {
    const prefixes = OFFICE_CATALOGUES.flatMap((catalogue) => catalogue.prefixes);
    expect(new Set(prefixes).size).toBe(prefixes.length);
    expect(new Set(OFFICE_CATALOGUES.map(({ rules }) => rules)).size).toBe(OFFICE_CATALOGUES.length);
  });

  it('une règle porte un préfixe de son fichier, et entre au catalogue ; aucune règle d’un préfixe de l’office n’est ailleurs', () => {
    const officeRuleIds = OFFICE_CATALOGUES.flatMap(({ lots, prefixes, rules }) =>
      Object.keys(rules).map((ruleId) => {
        expect(prefixes, `${lots} : ${ruleId}`).toContain(prefixOf(ruleId));
        return ruleId;
      }),
    );
    const officePrefixes = new Set(OFFICE_CATALOGUES.flatMap((catalogue) => catalogue.prefixes));
    const inCatalogue = RULE_IDS.filter((ruleId) => officePrefixes.has(prefixOf(ruleId)));
    expect([...inCatalogue].sort()).toEqual([...officeRuleIds].sort());
  });
});

describe('temps liturgique : phrase et numéros du Code (n. 71-77)', () => {
  // La phrase nomme la partie, jamais le temps entier : n. 72 mène le temps de Noël au 13 janvier, n. 72a
  // sa première partie au 5. Écrit à la main d'après le Code, pas recopié du catalogue.
  it.each([
    ['season.advent', 'Avent, du Ier dimanche de l’Avent à la vigile de Noël', '71'],
    ['season.christmas', 'temps de Noël proprement dit, de Noël au 5 janvier', '72 72a'],
    ['season.epiphany', 'temps de l’Épiphanie, du 6 au 13 janvier, dans le temps de Noël', '72 72b'],
    ['season.after-epiphany', 'temps « per annum », du 14 janvier au samedi avant la Septuagésime', '77'],
    [
      'season.septuagesima',
      'Septuagésime, du dimanche de la Septuagésime au mardi de la Quinquagésime',
      '73',
    ],
    [
      'season.lent',
      'Carême proprement dit, du mercredi des Cendres au samedi avant le Ier dimanche de la Passion',
      '74 74a',
    ],
    [
      'season.passion',
      'première semaine du temps de la Passion, du Ier dimanche de la Passion au samedi avant les Rameaux, dans le Carême',
      '74 74b',
    ],
    [
      'season.holy-week',
      'Semaine sainte, des Rameaux au Samedi saint, dans le temps de la Passion',
      '74b 75',
    ],
    [
      'season.easter',
      'temps de Pâques, de Pâques à la vigile de l’Ascension, dans le temps pascal',
      '76 76a',
    ],
    [
      'season.ascension',
      'temps de l’Ascension, de l’Ascension à la vigile de la Pentecôte, dans le temps pascal',
      '76 76b',
    ],
    [
      'season.pentecost-octave',
      'octave de la Pentecôte, de la Pentecôte au samedi suivant, dans le temps pascal',
      '76 76c',
    ],
    [
      'season.after-pentecost',
      'temps « per annum », de la Trinité au samedi avant le Ier dimanche de l’Avent',
      '77',
    ],
  ] as const)('%s', (ruleId, summary, numbers) => {
    const entry = getRuleCatalogueEntry(ruleId);
    expect(entry.summary).toBe(`Temps liturgique : ${summary}.`);
    expect(entry.citations.map(({ source, number }) => `${source} ${number}`)).toEqual(
      numbers.split(' ').map((number) => `CR ${number}`),
    );
  });
});
