// Modèles de phrase des règles de l'occurrence (relecture de P10 ; CLAUDE.md, « Modèle de phrase d'une
// règle ») : une étape notée sous une règle dont la phrase dit « ôté » doit avoir ôté son candidat, et
// une issue qui le garde prend une règle à part. `computeTestDay` le contrôle pour chaque jour des tests
// sans base (`listPhraseContradictions`) ; ce fichier vérifie la table et le contrôle lui-même.
import { describe, expect, it } from 'vitest';
import { RULE_CATALOGUE, type RuleCatalogueEntry } from '../../src/explanation/rule-catalogue.ts';
import {
  computeTestDay,
  listPhraseContradictions,
  OCCURRENCE_REMOVAL_RULES,
  officeHeaders,
} from '../support/liturgical-day.ts';

const ENTRIES = Object.entries(RULE_CATALOGUE) as [string, RuleCatalogueEntry][];

/** Règles de l'occurrence dont la phrase dit le candidat ôté (`true`) ou « pas ôté » (`false`). */
function listRemovalPhrases(): Record<string, boolean> {
  const phrases: Record<string, boolean> = {};
  for (const [ruleId, entry] of ENTRIES) {
    if (!ruleId.startsWith('occurrence.')) continue;
    if (/n’est pas ôtée?/u.test(entry.summary)) phrases[ruleId] = false;
    else if (/est ôtée?/u.test(entry.summary)) phrases[ruleId] = true;
  }
  return phrases;
}

describe('modèles de phrase des retraits', () => {
  it('chaque règle de l’occurrence qui dit « ôté » ou « pas ôté » est dans la table du contrôle', () => {
    const table = Object.fromEntries(
      Object.entries(OCCURRENCE_REMOVAL_RULES).map(([ruleId, rule]) => [ruleId, rule.isRemoved]),
    );
    expect(table).toEqual(listRemovalPhrases());
  });

  it('le contrôle voit une étape « ôté » dont le candidat est resté, et l’inverse', () => {
    const day = computeTestDay('2026-07-07', {
      headers: [
        ...officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;6'),
        ...officeHeaders('Sancti/07-07', 'Titulus;;Duplex;;5.9'),
      ],
      fixedEntries: [{ monthDay: '07-07', file: 'Sancti/07-07' }],
    });
    expect(day.day.occurrence.state.sanctoral.file).toBeNull();
    expect(listPhraseContradictions(day.day, day.steps)).toEqual([]);
    const kept = { ruleId: 'occurrence.c5-holy-name-saint-kept', parameters: {}, decision: null } as const;
    const removed = {
      ruleId: 'occurrence.b1-temporal-under-major-feast',
      parameters: {},
      decision: null,
    } as const;
    expect(listPhraseContradictions(day.day, [...day.steps, kept, removed])).toEqual([
      'occurrence.c5-holy-name-saint-kept : sanctoral null',
      'occurrence.b1-temporal-under-major-feast : temporal Tempora/Pent06-2',
    ]);
  });
});
