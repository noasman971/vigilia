// Règles de tri du contenu : priorité, égalité stricte, sensibilité à la casse.
import { describe, expect, test } from 'vitest';
import {
  ExclusionCounter,
  describeIneffectiveExclusions,
  listExclusionElements,
  matchExclusionRule,
  type ContentExclusions,
} from '../src/content-exclusions.ts';

const EXCLUSIONS: ContentExclusions = {
  files: [{ reason: 'Fichier hors de 1962.', paths: ['missa/Ordo/OrdoN', 'horas/Sancti/05-13n'] }],
  sectionNames: [{ reason: 'Notes de travail.', names: ['Comment'] }],
  sections: [
    { reason: 'Leçon en anglais.', path: 'horas/Sancti/04-23', section: 'Lectio94' },
    { reason: 'Note de travail.', path: 'horas/Psalterium/Special/Matutinum Special', section: ' ' },
    { reason: 'Couverte par le fichier.', path: 'horas/Sancti/05-13n', section: 'Comment' },
  ],
};

describe('matchExclusionRule', () => {
  test('priorité : file, puis sectionName, puis section', () => {
    expect(
      matchExclusionRule(EXCLUSIONS, { domain: 'horas', file: 'Sancti/05-13n', section: 'Comment' }),
    ).toEqual({ kind: 'file', reason: 'Fichier hors de 1962.', element: 'horas/Sancti/05-13n' });
    expect(
      matchExclusionRule(EXCLUSIONS, { domain: 'horas', file: 'Sancti/04-23', section: 'Comment' }),
    ).toEqual({
      kind: 'sectionName',
      reason: 'Notes de travail.',
      element: 'Comment',
    });
    expect(
      matchExclusionRule(EXCLUSIONS, { domain: 'horas', file: 'Sancti/04-23', section: 'Lectio94' }),
    ).toEqual({ kind: 'section', reason: 'Leçon en anglais.', element: 'horas/Sancti/04-23 [Lectio94]' });
  });

  test('égalité exacte : le domaine compte, pas de préfixe', () => {
    expect(
      matchExclusionRule(EXCLUSIONS, { domain: 'horas', file: 'Ordo/OrdoN', section: 'Oratio' }),
    ).toBeNull();
    expect(
      matchExclusionRule(EXCLUSIONS, { domain: 'missa', file: 'Ordo/OrdoNovus', section: 'X' }),
    ).toBeNull();
    expect(matchExclusionRule(EXCLUSIONS, { domain: 'missa', file: 'Ordo/Ordo', section: 'X' })).toBeNull();
    expect(
      matchExclusionRule(EXCLUSIONS, { domain: 'horas', file: 'Sancti/Bavaria/04-23', section: 'Lectio94' }),
    ).toBeNull();
  });

  test('sensible à la casse : Comment ne vise ni comment, ni Aproniani-Commentariensis, ni Psalterium/Comment', () => {
    const keep = (file: string, section: string) =>
      matchExclusionRule(EXCLUSIONS, { domain: 'horas', file, section });
    expect(keep('Sancti/04-23', 'comment')).toBeNull();
    expect(keep('Sancti/08-26', 'Aproniani-Commentariensis')).toBeNull();
    expect(keep('Psalterium/Comment', 'Oratio')).toBeNull();
    expect(keep('Psalterium/Comment', '__preamble')).toBeNull();
    expect(keep('sancti/04-23', 'Lectio94')).toBeNull();
  });

  test('section « » (une espace), sans trim', () => {
    const file = 'Psalterium/Special/Matutinum Special';
    expect(matchExclusionRule(EXCLUSIONS, { domain: 'horas', file, section: ' ' })?.kind).toBe('section');
    expect(matchExclusionRule(EXCLUSIONS, { domain: 'horas', file, section: '' })).toBeNull();
    expect(matchExclusionRule(EXCLUSIONS, { domain: 'horas', file, section: 'Invit' })).toBeNull();
  });
});

describe('ExclusionCounter', () => {
  test('un élément entièrement couvert par une règle prioritaire est sans effet', () => {
    const counter = new ExclusionCounter(EXCLUSIONS);
    const keys = [
      { domain: 'missa', file: 'Ordo/OrdoN', section: '__preamble' },
      { domain: 'horas', file: 'Sancti/05-13n', section: 'Comment' },
      { domain: 'horas', file: 'Sancti/04-23', section: 'Comment' },
      { domain: 'horas', file: 'Sancti/04-23', section: 'Lectio94' },
      { domain: 'horas', file: 'Psalterium/Special/Matutinum Special', section: ' ' },
    ] as const;
    for (const key of keys) {
      const match = matchExclusionRule(EXCLUSIONS, key);
      if (match) counter.record(match);
    }

    expect(counter.countElement('file', 'horas/Sancti/05-13n')).toBe(1);
    expect(counter.listIneffectiveElements()).toEqual([
      { kind: 'section', element: 'horas/Sancti/05-13n [Comment]', reason: 'Couverte par le fichier.' },
    ]);
    expect(describeIneffectiveExclusions(counter.listIneffectiveElements())).toMatch(
      /^Exclusion sans effet : section « horas\/Sancti\/05-13n \[Comment\] » \(faute de frappe/,
    );
  });

  test('liste des éléments, dans l’ordre du fichier', () => {
    expect(listExclusionElements(EXCLUSIONS).map((element) => element.element)).toEqual([
      'missa/Ordo/OrdoN',
      'horas/Sancti/05-13n',
      'Comment',
      'horas/Sancti/04-23 [Lectio94]',
      'horas/Psalterium/Special/Matutinum Special [ ]',
      'horas/Sancti/05-13n [Comment]',
    ]);
    expect(describeIneffectiveExclusions([])).toBeNull();
  });
});
