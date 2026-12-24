// Arrivée des gabarits (`Ordinarium/*.txt`), avec un gabarit factice : le script le lit sans changement, l'ordre
// des parties et les lignes fixes viennent de lui, et ce que calculent les fonctions ne bouge pas. Le gabarit est
// posé dans une copie réduite et temporaire ; celle du dépôt n'est jamais touchée. Ses lignes sont inventées : elles
// ne disent rien des vrais gabarits.
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { OracleHour } from '../src/liturgy/hours-line.ts';
import {
  HOURS_TEMPLATE_DIRECTORY,
  HOURS_TEMPLATE_NAMES,
  readHoursTemplate,
} from '../src/liturgy/hours-template.ts';
import { useHoursOracle } from './support/hours-process.ts';
import { COPY } from './support/oracle-process.ts';

const DAY = '2026-10-07';
const FAKE_MINOR = `#Psalmi

#Incipit fictum
v. Linea ficta omnium annorum.
v. Linea ficta aliorum annorum.
(sed rubrica 1960)
v. Linea ficta anni 1960.

#Hymnus

#Capitulum Responsorium Versus

#Oratio
`;

const runHours = useHoursOracle();
let copyDirectory = '';
let scaffold: OracleHour[] = [];
let templated: OracleHour[] = [];

beforeAll(async () => {
  copyDirectory = mkdtempSync(join(tmpdir(), 'vigilia-test-template-'));
  for (const path of ['web/cgi-bin', 'web/www/Tabulae', 'web/www/horas/Latin', 'web/www/missa/Latin']) {
    cpSync(join(COPY, path), join(copyDirectory, path), { recursive: true });
  }
  mkdirSync(join(copyDirectory, HOURS_TEMPLATE_DIRECTORY));
  writeFileSync(join(copyDirectory, HOURS_TEMPLATE_DIRECTORY, 'Minor.txt'), FAKE_MINOR);
  const request = { from: DAY, hours: ['Prima', 'Tertia'] } as const;
  [scaffold, templated] = await Promise.all([runHours(request), runHours({ ...request, copyDirectory })]);
});
afterAll(() => rmSync(copyDirectory, { recursive: true, force: true }));

function listLabels(hour: OracleHour | undefined): string[] {
  return (hour?.sections ?? []).map(({ label }) => label);
}

describe('un gabarit factice de Tierce', () => {
  test('Tierce le suit ; Prime, sans gabarit, garde l’échafaudage', () => {
    expect(templated.map(({ hour, template }) => [hour, template])).toEqual([
      ['Prima', 'scaffold'],
      ['Tertia', 'divinum-officium'],
    ]);
    expect(templated[0]).toEqual(scaffold[0]);
  });

  test('l’ordre des parties et les lignes fixes sont ceux du gabarit, conditions appliquées', () => {
    expect(listLabels(templated[1]).slice(0, 3)).toEqual(['Psalmi', 'Incipit fictum', 'Hymnus']);
    expect(listLabels(scaffold[1]).slice(0, 2)).toEqual(['Hymnus', 'Psalmi']);
    const fixed = templated[1]!.sections.find(({ label }) => label === 'Incipit fictum')!;
    expect(fixed.script).toBe('v. Linea ficta omnium annorum.\nv. Linea ficta anni 1960.');
  });

  test('état et contenu : les mêmes que sous l’échafaudage', () => {
    expect(templated[1]!.state).toEqual(scaffold[1]!.state);
    expect(templated[1]!.content).toEqual(scaffold[1]!.content);
    expect(templated[1]!.content.psalmody).not.toBeNull();
  });

  test('un gabarit sur six : l’oracle entier reste noté « échafaudage »', () => {
    const { files, state } = readHoursTemplate(copyDirectory);
    expect(state).toBe('scaffold');
    expect(HOURS_TEMPLATE_NAMES.filter((name) => files[name] !== null)).toEqual(['Minor']);
  });
});
