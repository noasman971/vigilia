// Ligne de commande sur la base publique (lot P16) : chaque jour de 2026, `day --explain` et
// `mass --explain --structure` rendent le code 0, sans paramètre de phrase laissé tel quel ni valeur
// « undefined » ou « null » ; puis les sorties que le plan de P16 donne à vérifier. Exige
// content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { convertDayOfYearToDate, countDaysInYear, formatCivilDate } from '@vigilia/liturgy-engine';
import { EXIT_CODES, runCommandLine, type CommandEnvironment, type OpenedEngineData } from '../src/index.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancer d'abord « npm run contenu:construire ».`,
  );
}
const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());

/** Données lues une fois ; la base reste ouverte jusqu'à la fin du fichier. */
const opened: OpenedEngineData = {
  data: readCalendarData(database.rows),
  texts: createTextLookup(database.rows),
  close: () => undefined,
};
const environment: CommandEnvironment = { openEngineData: () => opened };

/** Lance une commande sur la base publique. */
const run = (...args: string[]) => runCommandLine(args, environment);

/** Paramètre de phrase laissé tel quel (`{name}`), ou valeur absente rendue en texte. */
const LEFTOVER_PATTERN = /\{[a-zA-Z]+\}|\bundefined\b|\bnull\b|\[object /u;

describe('chaque jour de 2026', () => {
  test('day --explain et mass --explain --structure : code 0, phrases complètes', () => {
    const problems: string[] = [];
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(2026); dayOfYear++) {
      const date = formatCivilDate(convertDayOfYearToDate(2026, dayOfYear));
      for (const result of [run('day', date, '--explain'), run('mass', date, '--explain', '--structure')]) {
        if (result.exitCode !== EXIT_CODES.success)
          problems.push(`${date} : code ${result.exitCode} ${result.stderr}`);
        const leftover = LEFTOVER_PATTERN.exec(result.stdout);
        if (leftover !== null) problems.push(`${date} : « ${leftover[0]} »`);
      }
    }
    expect(problems).toEqual([]);
  }, 300_000);
});

describe('vérifications du plan de P16', () => {
  test('day 2026-10-07 --explain : Notre-Dame du Rosaire, étapes et note du Code', () => {
    const result = run('day', '2026-10-07', '--explain');
    expect(result.exitCode).toBe(EXIT_CODES.success);
    expect(result.stdout).toContain('Office : Beatæ Mariæ Virginis a Rosario (Sancti/10-07)');
    expect(result.stdout).toContain('Mémoires de Laudes : Sancti/10-07t (S. Marci Papæ Confessoris)');
    expect(result.stdout).toContain('Explication (office) :');
    expect(result.stdout).toMatch(/\nNuméros du Code des rubriques \(CR\) : .*à vérifier\.\n$/u);
  });

  test('mass 2026-10-07 : propres avec leurs sources, textes tels quels', () => {
    const result = run('mass', '2026-10-07');
    expect(result.exitCode).toBe(EXIT_CODES.success);
    expect(result.stdout).toContain('[Introitus]\nSources : missa/Sancti/10-07 [Introitus]\n');
    expect(result.stdout).toContain('$Oremus');
  });

  test('day 2025-01-05 --explain : décision en attente montrée', () => {
    const result = run('day', '2025-01-05', '--explain');
    expect(result.stdout).toContain(
      'Décision en attente : holyNameSundayJanuary5Commemoration (question ouverte au propriétaire)',
    );
    expect(result.stdout).toContain(
      'Décision holyNamePlacement : option do (provisoire, à valider par le propriétaire).',
    );
  });

  test('day 2049-03-09 : office de la férie, note du Code sans --explain ; mass : bloc de massPrecedenceRanks', () => {
    const day = run('day', '2049-03-09');
    expect(day.stdout).toContain(
      'Office : Feria Tertia infra Hebdomadam I in Quadragesima (Tempora/Quad1-2)',
    );
    expect(day.stdout).toMatch(/\nTableau des préséances \(CR n\. 91\) : /u);
    expect(day.stdout).toMatch(/\nNuméros du Code des rubriques \(CR\) : .*à vérifier\.\n$/u);
    const mass = run('mass', '2049-03-09', '--structure');
    expect(mass.stdout).toMatch(/Décision (à valider|en attente) : massPrecedenceRanks/u);
    // Sous une autre politique, le titre du bloc dit le réglage du registre, sans le dire appliqué.
    const underDo = run('mass', '2049-03-09', '--structure', '--policy', 'divinum-officium');
    expect(underDo.stdout).toContain('  Option prise (politique divinum-officium) : do (');
    const titles = underDo.stdout.split('\n').filter((line) => line.startsWith('Décision à valider : '));
    expect(titles.some((line) => line.startsWith('Décision à valider : massPrecedenceRanks ('))).toBe(true);
    expect(titles.filter((line) => !line.includes(', réglage courant provisoire ;'))).toEqual([]);
    expect(titles.filter((line) => line.includes('appliquée'))).toEqual([]);
  });

  test('mass 2023-05-18 --rubric papalCoronationAnniversary=may-18-with-impediments : omise, option imposée', () => {
    const result = run(
      'mass',
      '2023-05-18',
      '--structure',
      '--rubric',
      'papalCoronationAnniversary=may-18-with-impediments',
    );
    expect(result.stdout).toContain("Oraison de l'anniversaire du couronnement : omise");
    expect(result.stdout).toContain('Options imposées : papalCoronationAnniversary=may-18-with-impediments.');
    expect(result.stdout).toContain('  Option prise (imposée par --rubric) : may-18-with-impediments');
    const next = run(
      'mass',
      '2023-05-19',
      '--structure',
      '--rubric=papalCoronationAnniversary=may-18-with-impediments',
    );
    expect(next.stdout).toContain("Oraison de l'anniversaire du couronnement : dite (nom du pape : « N. »");
  });
});
