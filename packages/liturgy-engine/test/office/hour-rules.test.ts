// Les cinq [Rule] d'une heure (lot L3 ; ADR 0010, 5.2 ; docs/office.md, section 11), sans base. Un mot reste dans la
// règle qui le porte : aucune n'est fondue dans une autre.
import { describe, expect, it } from 'vitest';
import { parseRuleLines, type RuleLines } from '../../src/data/rule-lines.ts';
import { readHourRules } from '../../src/office/hour-rules.ts';
import { readOfficeRule } from '../../src/office/office-rule.ts';
import type { HourRuleSet } from '../../src/office/office-types.ts';

const rule = (...lines: readonly string[]): RuleLines => parseRuleLines(lines.join('\n'));

const lines = (given: Partial<HourRuleSet<RuleLines>>): HourRuleSet<RuleLines> => ({
  office: rule(),
  commune: null,
  exCommune: null,
  commemoration: null,
  scripture: null,
  ...given,
});

describe('readHourRules', () => {
  it('chaque champ est la lecture de la sienne', () => {
    const given: HourRuleSet<RuleLines> = {
      office: rule('9 lectiones'),
      commune: rule('Special Lectio 3'),
      exCommune: rule('Antiphonas horas'),
      commemoration: rule('Doxology=Nat'),
      scripture: rule('Laudes Litania'),
    };
    const rules = readHourRules(given);
    expect(rules).toEqual({
      office: readOfficeRule(given.office),
      commune: readOfficeRule(given.commune!),
      exCommune: readOfficeRule(given.exCommune!),
      commemoration: readOfficeRule(given.commemoration!),
      scripture: readOfficeRule(given.scripture!),
    });
    // Et rien ne passe de l'une à l'autre.
    expect(rules.office.matins.specialLesson).toBeNull();
    expect(rules.office.minorHourAntiphons).toBe('season');
    expect(rules.office.doxology).toBeNull();
    expect(rules.office.hasLitanyAtLauds).toBe(false);
  });

  it('une règle absente reste `null` : ce n’est pas une règle vide', () => {
    const rules = readHourRules(lines({}));
    expect([rules.commune, rules.exCommune, rules.commemoration, rules.scripture]).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(readHourRules(lines({ commune: rule() })).commune).toEqual(readOfficeRule(rule()));
  });

  it('16 août : le psaume 116 et les psaumes du dimanche ne sont que dans la règle du commun', () => {
    // Base : `Sancti/08-16` et `Commune/C5`. DO, 2027-08-16, Vêpres : 109, 110, 111, 112, 116.
    const commune = rule('Psalmi Dominica', 'Antiphonas horas', 'Psalm5 Vespera=116');
    const rules = readHourRules(
      lines({ office: rule('ex C5;mtv', '9 lectiones'), commune, exCommune: commune }),
    );
    expect(rules.office.majorHourPsalms).toBe('season');
    expect(rules.office.fifthVespersPsalm.psalm).toBeNull();
    expect(rules.commune?.majorHourPsalms).toBe('sunday');
    expect(rules.commune?.fifthVespersPsalm.psalm).toBe(116);
    expect(rules.exCommune?.minorHourPsalms).toBe('sunday');
    expect(rules.exCommune?.minorHourAntiphons).toBe('lauds');
    // L'hymne au vers changé vient de la règle du saint (`$winner{Rule}`, `sp` l. 539), pas de celle du commun.
    expect(rules.office.usesConfessorHymn).toBe(true);
    expect(rules.commune?.usesConfessorHymn).toBe(false);
  });

  it('commun « vide » : `commune` sans `exCommune`', () => {
    const rules = readHourRules(lines({ office: rule('vide C4;'), commune: rule('Psalmi Dominica') }));
    expect(rules.commune?.majorHourPsalms).toBe('sunday');
    expect(rules.exCommune).toBeNull();
  });
});
