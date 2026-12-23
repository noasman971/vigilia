// La liste des règles propres à DO de docs/fidelite.md (« Règles propres à DO ») dit la même chose que
// le catalogue des règles : mêmes règles `isDoOnly`, mêmes lignes de DO, mêmes décisions (ADR 0008,
// section 14). Les phrases et les nombres de jours, mesurés sur la base, ne sont pas contrôlés ici.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPOSITORY_ROOT } from '@vigilia/content-builder';
import {
  formatDoSourceCitation,
  getRuleCatalogueEntry,
  RULE_IDS,
  type RuleCatalogueEntry,
  type RuleId,
} from '@vigilia/liturgy-engine';

const HEADING = '### Règles propres à DO (`isDoOnly`)';
const FIDELITY = readFileSync(join(REPOSITORY_ROOT, 'docs', 'fidelite.md'), 'utf8').replaceAll('\r\n', '\n');

/** La section, de son titre au titre suivant. */
function readSection(): string {
  const [, after = ''] = FIDELITY.split(`${HEADING}\n`);
  return after.split(/^#{2,3} /mu)[0] ?? '';
}

/** Cellules des lignes du tableau dont la première est une règle. */
function readRows(): string[][] {
  const lines = readSection()
    .split('\n')
    .filter((line) => /^\| `[a-z]/u.test(line));
  return lines.map((line) =>
    line
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim()),
  );
}

/** Règle, lignes de DO et décisions, comme le tableau doit les écrire. */
function describeRule(id: RuleId): string[] {
  const entry: RuleCatalogueEntry = getRuleCatalogueEntry(id);
  const decisions = entry.decisionIds.map((decision) => `\`${decision}\``).join(', ');
  return [`\`${id}\``, entry.doSource.map(formatDoSourceCitation).join(', '), decisions || '—'];
}

describe('docs/fidelite.md : règles propres à DO', () => {
  const doOnly = RULE_IDS.filter((id) => getRuleCatalogueEntry(id).isDoOnly);

  it('mêmes règles que le catalogue, mêmes lignes de DO, mêmes décisions', () => {
    const rows = readRows().map(([id = '', , source = '', decisions = '']) => [id, source, decisions]);
    expect(rows).toEqual([...doOnly].sort().map(describeRule));
  });

  it('nombres de règles du texte', () => {
    expect(readSection()).toContain(`${doOnly.length} règles sur ${RULE_IDS.length} ;`);
  });

  it('chaque ligne dit ce que fait la règle, et un ou deux nombres de jours', () => {
    for (const cells of readRows()) {
      expect(cells).toHaveLength(5);
      expect(cells[1]).not.toBe('');
      expect(cells[4]).toMatch(/^\d+(?: ; \d+)?$/u);
    }
  });
});
