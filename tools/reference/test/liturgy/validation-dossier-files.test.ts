// Méta-tests du dossier de validation (docs/validation-des-rubriques.md ; ADR 0008, section 7.4,
// point 4) : il recopie le registre (docs/decisions-rubriques.md, qui fait foi) et les nombres de la
// comparaison. Relecture de P15 : le premier dossier recopiait un registre périmé ; puis le contrôle
// laissait passer des règles citées, des jours, une lecture ou un réglage faux. Chaque sorte d'erreur a
// ici sa copie abîmée, qui doit être refusée.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPOSITORY_ROOT } from '@vigilia/content-builder';
import {
  RUBRIC_DECISIONS,
  describeCurrentOption,
  hasDecisionPoint,
  type RubricDecision,
  type RubricDecisionId,
} from '@vigilia/liturgy-engine';
import { parseDecisionRegisterMarkdown } from '../../src/liturgy/decision-register-markdown.ts';
import { readLiturgyExpectedCounts } from '../../src/liturgy/liturgy-expected-counts.ts';
import { LITURGY_EXPECTED_COUNTS_PATH } from '../../src/liturgy/oracle-paths.ts';
import { listDossierProblems, readImpactTable, type DossierSources } from './validation-dossier.ts';

function readDocument(name: string): string {
  return readFileSync(join(REPOSITORY_ROOT, 'docs', name), 'utf8').replace(/\r\n/gu, '\n');
}

const REGISTER = readDocument('decisions-rubriques.md');
const DOSSIER = readDocument('validation-des-rubriques.md');
const SOURCES: DossierSources = {
  decisions: parseDecisionRegisterMarkdown(REGISTER).decisions,
  measured: readLiturgyExpectedCounts(LITURGY_EXPECTED_COUNTS_PATH).decisionDisagreements,
  impacts: readImpactTable(REGISTER),
};

/** Entrée des copies abîmées : jours listés, écarts comptés, impact mesuré. */
const SAMPLE = 'annunciationAndJosephAfterEaster';

/**
 * Problèmes qu'une copie abîmée ajoute à ceux du dossier. Un dossier en retard sur le registre ne fait
 * ainsi échouer que le premier test, dont le message cite les lignes à écrire.
 */
function listAddedProblems(text: string, sources: DossierSources = SOURCES): string[] {
  const known = listDossierProblems(DOSSIER, SOURCES);
  return listDossierProblems(text, sources).filter((problem) => !known.includes(problem));
}

/** Dossier dont la section de l'entrée est modifiée ; échoue si le motif n'y est pas. */
function damageSection(pattern: RegExp, replacement: string): string {
  const start = DOSSIER.indexOf(`\n### \`${SAMPLE}\``);
  const end = DOSSIER.indexOf('\n### ', start + 1);
  const section = DOSSIER.slice(start, end);
  const damaged = section.replace(pattern, () => replacement);
  if (damaged === section) throw new Error(`Copie abîmée : motif absent (${pattern.source}).`);
  return DOSSIER.slice(0, start) + damaged + DOSSIER.slice(end);
}

/** Dossier dont une cellule de la vue d'ensemble est modifiée (colonne comptée depuis 1). */
function damageOverview(column: number, value: string): string {
  return DOSSIER.split('\n')
    .map((line) => {
      if (!line.startsWith(`| [\`${SAMPLE}\`]`)) return line;
      const cells = line.split('|');
      cells[column] = ` ${value} `;
      return cells.join('|');
    })
    .join('\n');
}

describe('dossier de validation (docs/validation-des-rubriques.md)', () => {
  it('recopie le registre, les écarts attribués et l’impact de chaque option', () => {
    expect(listDossierProblems(DOSSIER, SOURCES)).toEqual([]);
  });

  it.each([
    ['question', /^- Question : /mu, '- Question : Autre. '],
    ['règles citées', /^- Règles citées : .*$/mu, '- Règles citées : CR n. 1.'],
    ['comportement de DO', /^- Comportement de DO : /mu, '- Comportement de DO : Autre. '],
    ['caractère explicite de la lecture', /\(non explicite\)/u, '(explicite)'],
    ['libellé d’une option', /^ {2}- `do` : /mu, '  - `do` : Autre. '],
    ['état', / ; état : `[a-z]+`/u, ' ; état : `autre`'],
    ['nombre de jours d’appliesOn', /(?<=`appliesOn`\) : )\d+/u, '999'],
    ['nombre de jours de disagreesOn', /(?<=`disagreesOn`, passe de fidélité\) : )\d+/u, '999'],
    ['date de disagreesOn', /(?<=`disagreesOn`, passe de fidélité\) : \d+ jours : )\d{4}/u, '1999'],
    ['écarts attribués', /(?<=\(jour × clé\) : )\d+/u, '999'],
    ['jours de l’impact', /(?<=remplaçait le réglage courant : )\d+/u, '999'],
    ['unités de l’impact', /\d+(?= unités : )/u, '999'],
    ['clés de l’impact', /(?<= unités : )\S+/u, 'missa.autre'],
    ['notes', /^- Notes du registre \(recopiées\) : /mu, '- Notes du registre (recopiées) : Autre. '],
    ['réponse', /^- Réponse du propriétaire.*$/mu, '- Réponse du propriétaire : autre.'],
  ])('refuse une section dont un champ est faux : %s', (_field, pattern, replacement) => {
    const problems = listAddedProblems(damageSection(pattern, replacement));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(`${SAMPLE}, section`);
  });

  it.each([
    ['sorte', 3, '`latent`'],
    ['phase', 4, '`9`'],
    ['réglage courant', 5, '`autre`'],
    ['état', 6, '`autre`'],
    ['jours', 7, '999'],
    ['écarts', 8, '999'],
  ])('refuse une vue d’ensemble fausse : %s', (_name, column, value) => {
    const problems = listAddedProblems(damageOverview(column, value));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(`${SAMPLE}, vue d’ensemble`);
  });

  it('refuse une section absente, en double ou inconnue', () => {
    const heading = `\n### \`${SAMPLE}\``;
    const problems = [
      DOSSIER.replace(heading, () => '\n#### Autre'),
      `${DOSSIER}${heading}\n`,
      `${DOSSIER}\n### \`ignota\`\n`,
    ].map((text) => listAddedProblems(text)[0]);
    expect(problems).toEqual([
      `${SAMPLE} : une section attendue, une seule`,
      `${SAMPLE} : une section attendue, une seule`,
      'ignota : section en trop',
    ]);
  });

  // Procédure « Modifier ce registre » : une réponse change aussi le dossier, à la main. Entrée prise :
  // la première sans réponse.
  it('une réponse au registre demande au dossier réglage, état, réponse, vue d’ensemble et nombres', () => {
    const answer = { state: 'decided', decidedOn: '2030-01-02', decisionNote: 'validé' };
    const { id } = SOURCES.decisions.find((decision) => decision.state !== 'decided')!;
    const decisions = SOURCES.decisions.map((decision) =>
      decision.id === id ? { ...decision, ...answer } : decision,
    );
    const problems = listAddedProblems(DOSSIER, { ...SOURCES, decisions });
    expect(problems).toHaveLength(4);
    expect(problems[0]).toMatch(/ligne attendue : - Réglage courant : `[a-z-]+` ; état : `decided`/u);
    expect(problems[1]).toContain('ligne attendue : - Réponse du propriétaire (2030-01-02) : validé.');
    expect(problems[2]).toContain(`${id}, vue d’ensemble, attendu : `);
    expect(problems[3]).toContain('état du registre, ligne attendue : ');
  });
});

describe('impact mesuré de chaque option (docs/decisions-rubriques.md)', () => {
  it('une ligne par option autre que le réglage courant, pour chaque point écrit à deux options ou plus', () => {
    // L'office (phase 5) n'a pas encore d'impact à mesurer : ses heures ne sont pas comparées (lot L6).
    const expected = (RUBRIC_DECISIONS as readonly RubricDecision[])
      .filter(({ id, phase }) => phase !== 5 && hasDecisionPoint(id as RubricDecisionId))
      .flatMap((decision) => {
        const current = describeCurrentOption(decision);
        return Object.keys(decision.options)
          .filter((option) => option !== current)
          .map((option) => `${decision.id} : ${current} → ${option}`);
      });
    const found = SOURCES.impacts.map((row) => `${row.id} : ${row.currentOption} → ${row.option}`);
    expect([...found].sort()).toEqual([...expected].sort());
  });
});
