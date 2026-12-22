// Ligne de commande sans base (lot P16 ; ADR 0008, section 9) : aide, codes de sortie (0, 1, 2, 3),
// rendu de day et de mass sur un contenu en mémoire (fichiers fictifs, textes de remplissage), blocs
// « Décision à valider » et « Décision en attente », ligne des années non comparées, JSON, point
// d'entrée cli.ts lancé par Node.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { ContentDatabaseError } from '@vigilia/content-reader';
import {
  getRubricDecision,
  listRubricDecisionOptions,
  type ComposedMass,
  type MassPlan,
} from '@vigilia/liturgy-engine';
import { EXIT_CODES, NOT_COMPARED_LINE, runCommandLine } from '../src/index.ts';
import {
  createMemoryEngineData,
  createMemoryEnvironment,
  createUnavailableEnvironment,
} from './support/memory-content.ts';

/** Lance une commande sur le contenu en mémoire. */
function run(...args: string[]) {
  const environment = createMemoryEnvironment();
  return { ...runCommandLine(args, environment), environment };
}

describe('aide', () => {
  test('sans argument, help, --help ou -h : aide, code 0, base non ouverte', () => {
    for (const args of [[], ['help'], ['--help'], ['-h'], ['day', '2026-10-07', '--help'], ['mass', '-h']]) {
      const result = run(...args);
      expect(result.exitCode).toBe(EXIT_CODES.success);
      expect(result.stdout).toMatch(/^Usage : liturgy-cli <commande> <AAAA-MM-JJ> \[options\]/u);
      expect(result.stdout).toMatch(/day <AAAA-MM-JJ>/u);
      expect(result.stdout).toMatch(/mass <AAAA-MM-JJ>/u);
      expect(result.stdout).toMatch(/--policy <politique>\s+divinum-officium, written-rubrics, current/u);
      expect(result.stdout).toMatch(/3 base absente, illisible ou d’une autre version de schéma/u);
      expect(result.environment.openedPaths).toEqual([]);
    }
  });

  test('plus de code « commande pas encore disponible »', () => {
    expect(EXIT_CODES).toEqual({ success: 0, computationError: 1, usageError: 2, databaseUnavailable: 3 });
  });
});

describe('erreurs d’usage : code 2, base non ouverte', () => {
  const cases: readonly (readonly [readonly string[], RegExp])[] = [
    [['office'], /^Commande inconnue : « office »\.$/mu],
    [['day'], /^Date attendue \(AAAA-MM-JJ\)\.$/mu],
    [['day', '07/10/2026'], /^Date illisible : « 07\/10\/2026 »/mu],
    [['day', '2026-02-30'], /^Date non acceptée/mu],
    [['day', '1500-01-01'], /^Date non acceptée/mu],
    [['day', '2026-10-07', '2026-10-08'], /^Argument en trop : « 2026-10-08 »\.$/mu],
    [['day', '2026-10-07', '--verbose'], /^Option inconnue : « --verbose »\.$/mu],
    [['day', '2026-10-07', '--structure'], /n'existe pas pour la commande day/u],
    [['day', '2026-10-07', '--mass-number', '1'], /« --mass-number » n'existe pas pour la commande day/u],
    [['day', '2026-10-07', '--policy'], /^Valeur attendue après « --policy »\.$/mu],
    [['day', '2026-10-07', '--db='], /^Valeur attendue après « --db »\.$/mu],
    [['day', '2026-10-07', '--db', ''], /^Valeur attendue après « --db »\.$/mu],
    [['day', '2026-10-07', '--policy='], /^Valeur attendue après « --policy »\.$/mu],
    [['day', '2026-10-07', '--rubric='], /^Valeur attendue après « --rubric »\.$/mu],
    [['mass', '2026-10-07', '--mass-number='], /^Valeur attendue après « --mass-number »\.$/mu],
    [['day', '2026-10-07', '--json=oui'], /ne prend pas de valeur/u],
    [
      ['day', '2026-10-07', '--policy', 'current', '--policy=current'],
      /Option donnée deux fois : « --policy »/u,
    ],
    [['day', '2026-10-07', '--policy', 'rubrics'], /^Réglage : politique inconnue : « rubrics »/mu],
    [['day', '2026-10-07', '--rubric', 'roseVestments'], /Forme attendue : --rubric <id>=<option>/u],
    [['day', '2026-10-07', '--rubric', '=do'], /Forme attendue : --rubric <id>=<option>/u],
    [['day', '2026-10-07', '--rubric', 'nothing=do'], /^Réglage : décision inconnue : « nothing »/mu],
    [['day', '2026-10-07', '--rubric', 'roseVestments=pink'], /option inconnue pour roseVestments/u],
    [
      ['day', '2026-10-07', '--rubric', 'roseVestments=do', '--rubric=roseVestments=violet-or-rose'],
      /Décision imposée deux fois : « roseVestments »/u,
    ],
    [['mass', '2026-10-07', '--mass-number', '0'], /Numéro de messe attendu/u],
    [['mass', '2026-10-07', '--mass-number', 'deux'], /Numéro de messe attendu/u],
  ];

  test.each(cases)('%j', (args, message) => {
    const result = run(...args);
    expect(result.exitCode).toBe(EXIT_CODES.usageError);
    expect(result.stdout).toBe('');
    expect(result.stderr).toMatch(message);
    expect(result.stderr).toMatch(/Aide : liturgy-cli --help\n$/u);
    expect(result.environment.openedPaths).toEqual([]);
  });

  test('tous les problèmes sont dits ensemble', () => {
    const result = run('day', '2026-10-07', '--policy', 'x', '--structure', '--rubric', 'nothing=do');
    expect(result.stderr.split('\n').filter((line) => line !== '')).toHaveLength(4);
  });

  test('messe absente du jour : code 2 après le calcul, base fermée', () => {
    const result = run('mass', '2026-10-07', '--mass-number', '2');
    expect(result.exitCode).toBe(EXIT_CODES.usageError);
    expect(result.stderr).toMatch(/^Le 2026-10-07 n'a pas de messe 2 \(messes du jour : 1\)\.$/mu);
    expect(result.environment.opened.closeCount()).toBe(1);
  });
});

/** Contenu en mémoire dont la lecture des textes échoue. */
function createFailingEnvironment(error: Error) {
  const opened = createMemoryEngineData();
  const texts = {
    hasFile: opened.texts.hasFile,
    findVariants: () => {
      throw error;
    },
  };
  return { opened, environment: createMemoryEnvironment({ ...opened, texts }) };
}

describe('base indisponible : code 3', () => {
  test.each(['missing', 'wrong-schema-version', 'corrupt'] as const)('%s', (code) => {
    const result = runCommandLine(
      ['day', '2026-10-07', '--db', 'x.sqlite'],
      createUnavailableEnvironment(code),
    );
    expect(result.exitCode).toBe(EXIT_CODES.databaseUnavailable);
    expect(result.stdout).toBe('');
    expect(result.stderr).toMatch(/^Base de contenu indisponible : x\.sqlite\.\n/u);
    expect(result.stderr).toMatch(/npm run contenu:construire/u);
  });

  test('base illisible pendant la composition : code 3, base fermée', () => {
    const { opened, environment } = createFailingEnvironment(
      new ContentDatabaseError('corrupt', 'Valeur illisible.'),
    );
    const result = runCommandLine(['mass', '2026-10-07'], environment);
    expect(result.exitCode).toBe(EXIT_CODES.databaseUnavailable);
    expect(result.stderr).toMatch(/^Valeur illisible\.\n/u);
    expect(opened.closeCount()).toBe(1);
  });
});

describe('erreur du calcul : code 1', () => {
  test('exception du moteur ou de la lecture : message, base fermée', () => {
    const { opened, environment } = createFailingEnvironment(new Error('lecture impossible'));
    const result = runCommandLine(['mass', '2026-10-07'], environment);
    expect(result.exitCode).toBe(EXIT_CODES.computationError);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe('Erreur du calcul : lecture impossible\n');
    expect(opened.closeCount()).toBe(1);
  });
});

describe('day', () => {
  test('en-tête, réglages, sans ligne « Non comparé » en 2026 ; --db transmis tel quel', () => {
    const result = run('day', '2026-10-07', '--db', 'autre.sqlite');
    expect(result.exitCode).toBe(EXIT_CODES.success);
    expect(result.stderr).toBe('');
    expect(result.environment.openedPaths).toEqual(['autre.sqlite']);
    expect(result.environment.opened.closeCount()).toBe(1);
    const lines = result.stdout.split('\n');
    expect(lines.slice(0, 3)).toEqual([
      'Jour : mercredi 7 octobre 2026 (2026-10-07)',
      'Temporal : Pent19-3',
      'Office : Festum fictum primum (Sancti/10-07)',
    ]);
    expect(lines).toContain('Politique : current (réglage courant de chaque décision du registre).');
    expect(result.stdout).not.toContain(NOT_COMPARED_LINE);
    expect(result.stdout).not.toContain('Explication');
    // La ligne n. 91 cite le Code : la note des numéros « à vérifier » finit la sortie (Q-E1).
    expect(lines.filter((line) => line.startsWith('Tableau des préséances (CR n. 91) : '))).toHaveLength(1);
    expect(result.stdout).toMatch(/\n\nNuméros du Code des rubriques \(CR\) : .*à vérifier\.\n$/u);
  });

  test('base par défaut : chemin null', () => {
    expect(run('day', '2026-10-07').environment.openedPaths).toEqual([null]);
  });

  test.each([
    ['2019-12-31', true],
    ['2020-01-01', false],
    ['2050-12-31', false],
    ['2051-01-01', true],
    ['1583-10-15', true],
    ['4099-12-31', true],
  ])('%s : ligne « Non comparé à Divinum Officium » %s', (date, isShown) => {
    const day = run('day', date);
    const mass = run('mass', date, '--structure');
    expect(day.exitCode).toBe(EXIT_CODES.success);
    expect(mass.exitCode).toBe(EXIT_CODES.success);
    expect(day.stdout.includes(`\n${NOT_COMPARED_LINE}\n`)).toBe(isShown);
    expect(mass.stdout.includes(`\n${NOT_COMPARED_LINE}\n`)).toBe(isShown);
  });

  test('--explain : étapes numérotées, règles, lignes de DO, note des numéros du Code', () => {
    const result = run('day', '2026-10-07', '--explain', '--policy=divinum-officium');
    expect(result.stdout).toContain('Politique : divinum-officium (option de Divinum Officium partout).');
    expect(result.stdout).toContain(
      'Explication (office) :\n  1. Saint de rang supérieur au temporal : le saint gagne.',
    );
    expect(result.stdout).toContain('     Règles : CR n. 91. Lignes de DO : `hc` l. 484-485.');
    expect(result.stdout).toMatch(/\nNuméros du Code des rubriques \(CR\) : .*à vérifier\.\n$/u);
  });

  test('bloc « Décision à valider » : roseVestments à Gaudete, office et messe réunis', () => {
    const result = run('day', '2026-12-13');
    const decision = getRubricDecision('roseVestments');
    expect(decision.status.state).toBe('provisional');
    expect(result.stdout).toContain(
      'Décision à valider : roseVestments (lecture des rubriques écrites : option violet-or-rose, réglage courant provisoire ; à valider par le propriétaire)',
    );
    expect(result.stdout).toContain(`  Question : ${decision.question}`);
    expect(result.stdout).toContain('  Option prise (politique current) : violet-or-rose');
    expect(result.stdout).toContain('  Autre issue : do (Rose) ; issue : rose.');
    expect(result.stdout).toContain('  Registre : docs/decisions-rubriques.md, entrée roseVestments.');
    expect(result.stdout.match(/Option prise/gu)).toHaveLength(1);
    expect(result.stdout).toContain("Couleur de l'office : violet ou rose");
  });

  test('bloc sous une autre politique et sous une option imposée : le titre ne dit pas « appliquée »', () => {
    const title =
      'Décision à valider : roseVestments (lecture des rubriques écrites : option violet-or-rose, réglage courant provisoire ; à valider par le propriétaire)';
    const underDo = run('day', '2026-12-13', '--policy', 'divinum-officium');
    expect(underDo.stdout).toContain(`\n${title}\n`);
    const titles = underDo.stdout.split('\n').filter((line) => line.startsWith('Décision à valider : '));
    expect(titles.filter((line) => line.includes('appliquée'))).toEqual([]);
    expect(underDo.stdout).toContain(
      '  Option prise (politique divinum-officium) : do (Rose) ; issue : rose.',
    );
    expect(underDo.stdout).toContain('  Autre issue : violet-or-rose');
    const imposed = run('day', '2026-12-13', '--rubric', 'roseVestments=do');
    expect(imposed.stdout).toContain('Options imposées : roseVestments=do.');
    expect(imposed.stdout).toContain(`\n${title}\n`);
    expect(imposed.stdout).toContain('  Option prise (imposée par --rubric) : do (Rose) ; issue : rose.');
  });

  test('aucun bloc un jour sans désaccord', () => {
    expect(run('day', '2026-10-07').stdout).not.toMatch(/Décision (à valider|en attente)/u);
  });

  test('--json : LiturgicalDay, dates en AAAA-MM-JJ, Map en objet', () => {
    const result = run('day', '2026-10-07', '--json');
    const day = JSON.parse(result.stdout) as Record<string, unknown> & {
      office: { precedence: { winnerFile: string }; candidates: { transfer: { yearTables: object } } };
    };
    expect(day.date).toBe('2026-10-07');
    expect(day.policy).toBe('current');
    expect(day.office.precedence.winnerFile).toBe('Sancti/10-07');
    expect(day.office.candidates.transfer.yearTables).toEqual(
      expect.objectContaining({ do: expect.any(Object) }),
    );
    expect(result.stdout).not.toMatch(/"year":/u);
  });
});

describe('mass', () => {
  test('en-tête, clés de l’Ordo, sections dans l’ordre, textes et marques « manquant » tels quels', () => {
    const result = run('mass', '2026-10-07');
    expect(result.exitCode).toBe(EXIT_CODES.success);
    expect(result.stdout).toContain('Messe du jour : mercredi 7 octobre 2026 (2026-10-07)');
    expect(result.stdout).toContain('Messes du jour : 1 (montrée par défaut : messe 1)');
    expect(result.stdout).toContain('Messe 1 : Festum fictum primum (Sancti/10-07)');
    expect(result.stdout).toContain('  Gloria : oui. Credo : non.');
    expect(result.stdout).toContain("  Oraison de l'anniversaire du couronnement : omise");
    expect(result.stdout).toContain(
      '[Introitus]\nSources : missa/Sancti/10-07 [Introitus]\nTextus primus.\n',
    );
    expect(result.stdout).toContain('⟦manquant Sancti/10-07:Lectio⟧');
    expect(result.stdout).toContain('$Oremus');
    const sections = [...result.stdout.matchAll(/^\[(\w+)\]$/gmu)].map((match) => match[1]);
    expect(sections).toEqual([
      'Introitus',
      'Oratio',
      'Lectio',
      'Graduale',
      'Evangelium',
      'Offertorium',
      'Secreta',
      'Prefatio',
      'Communio',
      'Postcommunio',
    ]);
  });

  test('--structure : sources sans les textes', () => {
    const result = run('mass', '2026-10-07', '--structure');
    expect(result.stdout).toContain('[Introitus]\nSources : missa/Sancti/10-07 [Introitus]\n');
    expect(result.stdout).not.toContain('Textus primus.');
    expect(result.stdout).not.toContain('⟦manquant');
  });

  test('crédo sous current : bloc « Décision à valider » credoSecondClassFeasts', () => {
    const result = run('mass', '2026-10-07');
    expect(result.stdout).toContain('Décision à valider : credoSecondClassFeasts');
    expect(result.stdout).toContain('  Autre issue : do (Credo) ; issue : Credo.');
    expect(run('mass', '2026-10-07', '--policy', 'divinum-officium').stdout).toContain(
      '  Gloria : oui. Credo : oui.',
    );
  });

  test('deux messes : bloc « Décision en attente » massNumbersShown, messe 1 montrée', () => {
    const result = run('mass', '2026-11-17');
    expect(getRubricDecision('massNumbersShown').status.state).toBe('pending');
    expect(result.stdout).toContain('Messes du jour : 2 (montrée par défaut : messe 1)');
    expect(result.stdout).toContain(
      'Décision en attente : massNumbersShown (question ouverte au propriétaire)',
    );
    expect(result.stdout).toContain('  Autre issue : choose-per-day');
    expect(result.stdout).toContain('Messe 1 : ');
    expect(result.stdout).not.toContain('Messe 2 : ');
  });

  test('au choix : chaque messe composée ; --mass-number : celle-là seule', () => {
    const all = run('mass', '2026-11-17', '--rubric', 'massNumbersShown=choose-per-day', '--structure');
    expect(all.stdout).toContain('Messes du jour : 2 (montrée par défaut : au choix)');
    expect(all.stdout).toContain('Messe 1 : ');
    expect(all.stdout).toContain('Messe 2 : ');
    const second = run('mass', '2026-11-17', '--mass-number=2', '--structure');
    expect(second.stdout).not.toContain('Messe 1 : ');
    expect(second.stdout).toContain('Messe 2 : Festum fictum alterum (Sancti/11-17)');
  });

  test('« Full text » : aucune section, explication de chaque calcul', () => {
    const result = run('mass', '2026-04-03', '--explain');
    expect(result.stdout).toContain('  Règle « Full text » : formulaire donné en entier');
    expect(result.stdout).toContain('Propres de la messe 1 : aucune section (« Full text »).');
    expect(result.stdout).toContain('Explication (jour de la messe) :');
    expect(result.stdout).toContain('Explication (messe 1) :');
    expect(result.stdout).toContain('Explication (propres de la messe 1) : aucune étape notée.');
    expect(result.stdout).toContain('     Règle propre à Divinum Officium. Lignes de DO : `ordo` l. 35-39.');
  });

  test('--json : plan et messes composées ; --structure ôte les textes', () => {
    const full = JSON.parse(run('mass', '2026-10-07', '--json').stdout) as {
      plan: MassPlan & { date: string };
      composed: ComposedMass[];
    };
    expect(full.plan.date).toBe('2026-10-07');
    expect(full.plan.masses[0]?.gloria).toBe(true);
    expect(full.composed).toHaveLength(1);
    expect(full.composed[0]?.sections[0]?.text).toMatch(/^Textus primus\.\n/u);
    const structure = JSON.parse(run('mass', '2026-10-07', '--json', '--structure').stdout) as typeof full;
    expect(structure.composed[0]?.sections[0]).toEqual({
      section: 'Introitus',
      sources: [{ domain: 'missa', file: 'Sancti/10-07', section: 'Introitus', variantCondition: '' }],
    });
  });
});

describe('registre lu tel qu’il est', () => {
  test('chaque option d’une décision peut être imposée', () => {
    for (const option of listRubricDecisionOptions(getRubricDecision('roseVestments'))) {
      expect(run('day', '2026-12-13', '--rubric', `roseVestments=${option}`).exitCode).toBe(
        EXIT_CODES.success,
      );
    }
  });
});

// Chaque lancement charge le moteur en retirant les types : plusieurs secondes sur un poste chargé.
const SPAWN_TIMEOUT = 60_000;

describe('cli.ts', () => {
  const cliPath = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
  const runCli = (...args: string[]) =>
    spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', cliPath, ...args],
      {
        encoding: 'utf8',
      },
    );

  test(
    's’exécute avec Node en retirant les types : aide, code 0',
    () => {
      const help = runCli('--help');
      expect(help.status).toBe(EXIT_CODES.success);
      expect(help.stdout).toMatch(/^Usage : liturgy-cli/u);
    },
    SPAWN_TIMEOUT,
  );

  test(
    'base absente : code 3 ; date fausse : code 2',
    () => {
      const folder = mkdtempSync(join(tmpdir(), 'liturgy-cli-'));
      try {
        const absent = runCli('day', '2026-10-07', '--db', join(folder, 'absente.sqlite'));
        expect(absent.status).toBe(EXIT_CODES.databaseUnavailable);
        expect(absent.stderr).toMatch(/^Base de contenu absente : .*absente\.sqlite\./u);
        const wrongDate = runCli('day', '2026-13-01');
        expect(wrongDate.status).toBe(EXIT_CODES.usageError);
      } finally {
        rmSync(folder, { recursive: true, force: true });
      }
    },
    SPAWN_TIMEOUT,
  );
});
