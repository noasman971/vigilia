// Ligne de commande sans base (lot P16 ; ADR 0008, section 9) : aide, codes de sortie (0, 1, 2, 3),
// rendu de day, de mass et de hour sur un contenu en mémoire (fichiers fictifs, textes de remplissage), blocs
// « Décision à valider » et « Décision en attente », ligne des années non comparées, JSON, point
// d'entrée cli.ts lancé par Node.
import { spawnSync, type SpawnSyncOptions } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { ContentDatabaseError } from '@vigilia/content-reader';
import {
  getRubricDecision,
  listRubricDecisionOptions,
  OFFICE_HOURS,
  type ComposedHour,
  type ComposedMass,
  type MassPlan,
} from '@vigilia/liturgy-engine';
import { EXIT_CODES, NOT_COMPARED_LINE, runCommandLine, type HourCompleteness } from '../src/index.ts';
import {
  createMemoryEngineData,
  createMemoryEnvironment,
  createUnavailableEnvironment,
} from './support/memory-content.ts';
import {
  createMemoryHourData,
  MEMORY_HOUR_TEXTS,
  MEMORY_LITTLE_OFFICE_TEXTS,
} from './support/memory-hours.ts';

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
      expect(result.stdout).toMatch(/hour <AAAA-MM-JJ> <heure>/u);
      expect(result.stdout).toContain(`heures : ${OFFICE_HOURS.join(', ')}\n`);
      expect(result.stdout).toMatch(
        /--priest\s+récitant prêtre ou diacre \(par défaut : ni l’un ni l’autre\)/u,
      );
      expect(result.stdout).toMatch(
        /--little-office\s+Petit Office de la Sainte Vierge, livre à part \(par défaut : office du jour\)/u,
      );
      expect(result.stdout).toMatch(/--policy <politique>\s+divinum-officium, written-rubrics, current/u);
      expect(result.stdout).toMatch(/3 base absente, occupée, illisible ou d’une autre version de schéma/u);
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
    [['hour'], /^Date attendue \(AAAA-MM-JJ\)\.\nHeure attendue après la date \(matins, .*, compline\)\.$/mu],
    [['hour', '2026-10-07'], /^Heure attendue après la date \(matins, lauds, .*, compline\)\.$/mu],
    [['hour', '2026-13-07', 'lauds'], /^Date non acceptée : 2026-13-7 /mu],
    [['hour', '2026-10-07', 'tierce'], /^Heure inconnue : « tierce » \(heures : matins, .*, compline\)\.$/mu],
    [['hour', '2026-10-07', 'terce', 'sext'], /^Argument en trop : « sext »\.$/mu],
    [
      ['hour', '2026-10-07', 'terce', '--mass-number', '1'],
      /« --mass-number » n'existe pas pour la commande hour/u,
    ],
    [['hour', '2026-10-07', 'terce', '--priest=oui'], /ne prend pas de valeur/u],
    [['day', '2026-10-07', '--priest'], /« --priest » n'existe pas pour la commande day/u],
    [['mass', '2026-10-07', '--priest'], /« --priest » n'existe pas pour la commande mass/u],
    [['day', '2026-10-07', '--little-office'], /« --little-office » n'existe pas pour la commande day/u],
    [['mass', '2026-10-07', '--little-office'], /« --little-office » n'existe pas pour la commande mass/u],
    [['hour', '2026-10-07', 'terce', '--little-office=oui'], /« --little-office » ne prend pas de valeur/u],
    [
      ['hour', '2026-10-07', '--little-office'],
      /^Heure attendue après la date \(matins, .*, compline\)\.$/mu,
    ],
    [
      ['hour', '2026-10-07', 'terce', '--little-office', '--mass-number', '1'],
      /« --mass-number » n'existe pas pour la commande hour/u,
    ],
    [['day', '2026-10-07', 'lauds'], /^Argument en trop : « lauds »\.$/mu],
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

  test('base occupée par une construction : code 3, sans conseil de la construire', () => {
    const result = runCommandLine(['day', '2026-10-07'], createUnavailableEnvironment('busy'));
    expect(result.exitCode).toBe(EXIT_CODES.databaseUnavailable);
    expect(result.stderr).toBe('Base de contenu indisponible : défaut.\n');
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
    expect(lines.slice(0, 4)).toEqual([
      'Jour : mercredi 7 octobre 2026 (2026-10-07)',
      'Temps liturgique : temps « per annum » (après la Pentecôte)',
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
      'Explication (office) :\n  1. Temps liturgique : temps « per annum », de la Trinité au samedi avant le Ier dimanche de l’Avent.\n     Règles : CR n. 77. Lignes de DO : `Date` l. 18-78.\n  2. Saint de rang supérieur au temporal : le saint gagne.',
    );
    expect(result.stdout).toContain('     Règles : CR n. 91. Lignes de DO : `hc` l. 484-485.');
    expect(result.stdout).toMatch(/\nNuméros du Code des rubriques \(CR\) : .*à vérifier\.\n$/u);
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
    const result = run('mass', '2026-10-07', '--policy', 'written-rubrics');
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

  test('Credo selon l’option : politique, ou --rubric', () => {
    const readMass = (...args: string[]) => run('mass', '2026-10-07', ...args).stdout;
    expect(readMass('--policy', 'written-rubrics')).toContain('  Gloria : oui. Credo : non.');
    expect(readMass('--policy', 'divinum-officium')).toContain('  Gloria : oui. Credo : oui.');
    expect(readMass('--rubric', 'credoSecondClassFeasts=do')).toContain('  Gloria : oui. Credo : oui.');
  });

  test('deux messes, option do de massNumbersShown : messe 1 montrée', () => {
    const result = run('mass', '2026-11-17', '--rubric', 'massNumbersShown=do');
    expect(result.stdout).toContain('Messes du jour : 2 (montrée par défaut : messe 1)');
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

  test('« Full text » : [Prelude] seule, aucune section de l’Ordo, explication de chaque calcul', () => {
    const result = run('mass', '2026-04-03', '--explain');
    expect(result.stdout).toContain(
      "  Règle « Full text » : la section [Prelude] du formulaire tient lieu de l'Ordo. Gloria, Credo,",
    );
    // Rien n'est affirmé du Gloria ni du Credo, en tête comme dans l'explication.
    expect(result.stdout).not.toMatch(/(?:Gloria|Credo) (?::|dit|omis)/u);
    expect(result.stdout).toContain(
      [
        '',
        '[Prelude]',
        'Sources : missa/Tempora/Quad6-5 [Prelude]',
        '!Rubrica ficta',
        'Textus quartus.',
        '',
        '',
        '',
        "Propres de la messe 1 : aucune section de l'Ordo (« Full text »).",
        '',
      ].join('\n'),
    );
    expect(result.stdout).not.toContain('Parties ajoutées : ');
    expect(result.stdout).toContain(
      'Messe 1 : règle « Full text », seule la section [Prelude] de Tempora/Quad6-5 est rendue, à la place de l’Ordo.',
    );
    expect(result.stdout).toContain('Explication (jour de la messe) :');
    expect(result.stdout).toContain('Explication (messe 1) :');
    expect(result.stdout).toContain('Explication (propres de la messe 1) : aucune étape notée.');
    expect(result.stdout).toContain('     Règle propre à Divinum Officium. Lignes de DO : `ordo` l. 35-53.');
  });

  test('parties ajoutées : [Prelude] avant l’Ordo, [Post Missam] après, absence dite', () => {
    const result = run('mass', '2026-03-29', '--explain');
    expect(result.stdout).toContain(
      "\n  Parties ajoutées : [Prelude] avant l'Ordo ; [Post Missam] après l'Ordo\n  Préface : ",
    );
    const titles = [...result.stdout.matchAll(/^\[([\w ]+)\]$/gmu)].map((match) => match[1]);
    expect(titles).toHaveLength(12);
    expect([titles[0], titles[1], titles[10], titles[11]]).toEqual([
      'Prelude',
      'Introitus',
      'Postcommunio',
      'Post Missam',
    ]);
    expect(result.stdout).toContain(
      '\n[Prelude]\nSources : missa/Tempora/Quad6-0 [Prelude]\nTextus quintus.\n_\n&Gloria\n',
    );
    expect(result.stdout).toContain(
      '\n[Post Missam]\nSources : aucune\n⟦manquant Tempora/Quad6-0:Post Missam⟧\n',
    );
    expect(result.stdout).toContain(
      'Messe 1 : règle « Prelude », section [Prelude] de Tempora/Quad6-0 rendue avant l’Ordo.',
    );
    expect(result.stdout).toContain(
      'Messe 1 : règle « Post Missam », section [Post Missam] de Tempora/Quad6-0 rendue après l’Ordo.',
    );
  });

  test('parties ajoutées, --structure et --json : sources sans les textes', () => {
    const structure = run('mass', '2026-03-29', '--structure').stdout;
    expect(structure).toContain('\n[Prelude]\nSources : missa/Tempora/Quad6-0 [Prelude]\n\n[Introitus]\n');
    expect(structure).toContain('\n[Post Missam]\nSources : aucune\n');
    expect(structure).not.toContain('Textus quintus.');
    expect(structure).not.toContain('⟦manquant Tempora/Quad6-0:Post Missam⟧');
    const read = (...args: string[]) =>
      (JSON.parse(run('mass', ...args, '--json').stdout) as { composed: ComposedMass[] }).composed[0]!;
    const source = { domain: 'missa', file: 'Tempora/Quad6-0', section: 'Prelude', variantCondition: '' };
    const full = read('2026-03-29');
    expect(full.prelude).toEqual({
      section: 'Prelude',
      text: 'Textus quintus.\n_\n&Gloria\n\n',
      sources: [source],
    });
    expect(full.postMissam?.text).toBe('⟦manquant Tempora/Quad6-0:Post Missam⟧\n');
    const bare = read('2026-03-29', '--structure');
    expect(bare.prelude).toEqual({ section: 'Prelude', sources: [source] });
    expect(bare.postMissam).toEqual({ section: 'Post Missam', sources: [] });
    const without = read('2026-10-07', '--structure');
    expect([without.prelude, without.postMissam]).toEqual([null, null]);
  });

  test('« Full text », --json : aucune clé de l’Ordo, avec ou sans les textes', () => {
    for (const options of [[], ['--structure']]) {
      const { stdout } = run('mass', '2026-04-03', '--json', ...options);
      const { plan } = JSON.parse(stdout) as { plan: MassPlan };
      expect(plan.masses).toHaveLength(1);
      expect(plan.masses[0]).toMatchObject({
        isFullText: true,
        addedParts: ['Prelude'],
        gloria: null,
        credo: null,
        coronation: null,
        preface: null,
        communicantes: null,
        hancIgitur: null,
        dismissal: null,
        lastGospel: null,
        propagation: null,
        commemorations: [],
      });
      expect(stdout).not.toMatch(/"mass\.(?:gloria|credo)"/u);
    }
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

describe('hour', () => {
  /** Lance `hour` sur les heures en mémoire. */
  const runHour = (...args: string[]) => {
    const environment = createMemoryEnvironment(createMemoryHourData());
    return { ...runCommandLine(['hour', ...args], environment), environment };
  };

  test('en-tête, puis la partie, ses sources et ses textes ; base ouverte une fois, puis fermée', () => {
    const result = runHour('2026-10-07', 'compline', '--policy', 'divinum-officium', '--db', 'autre.sqlite');
    expect([result.exitCode, result.stderr]).toEqual([EXIT_CODES.success, '']);
    expect(result.environment.openedPaths).toEqual(['autre.sqlite']);
    expect(result.environment.opened.closeCount()).toBe(1);
    expect(result.stdout).toMatch(
      /^Heure : Complies \(compline\), mercredi 7 octobre 2026 \(2026-10-07\)\nComposition : heure entière \(1 partie\)\.\n/u,
    );
    expect(result.stdout).toContain(
      '\nPolitique : divinum-officium (option de Divinum Officium partout).\n\n[special] Oratio\nSources : horas/Sancti/10-07 [Special Completorium] ; horas/Psalterium/Common/Prayers [Oremus]\nTextus sextus.\nOratio ficta.\n',
    );
    expect(result.stdout).not.toContain('Explication');
  });

  test('--structure : sans les textes ; --explain : le choix de l’office et les textes ; --priest', () => {
    const structure = runHour('2026-10-07', 'compline', '--structure').stdout;
    expect(structure).toContain('[Special Completorium]');
    expect(structure).not.toMatch(/Textus|Oratio ficta/u);
    const explained = runHour('2026-10-07', 'compline', '--explain').stdout;
    expect(explained).toMatch(/\nExplication \(office de l'heure\) :\n {2}1\. /u);
    expect(explained).toMatch(/\nExplication \(textes de l'heure\) :\n {2}1\. /u);
    expect(explained).toMatch(/\nNuméros du Code des rubriques \(CR\) : .*à vérifier\.\n$/u);
    expect(explained).toContain('\nRécitant : ni prêtre ni diacre (par défaut)\n');
    expect(runHour('2026-10-07', 'compline', '--priest').stdout).toContain(
      '\nRécitant : prêtre ou diacre (--priest)\n',
    );
  });

  type HourJson = HourCompleteness & {
    hour: Omit<ComposedHour, 'office'> & { office: { date: string; officeDate: string; file: string } };
  };
  test('--json : l’heure et ce qui lui manque, dates en AAAA-MM-JJ ; --structure ôte les textes', () => {
    const read = (...args: string[]) =>
      JSON.parse(runHour('2026-10-07', 'compline', '--json', ...args).stdout) as HourJson;
    const { hour, ...completeness } = read();
    expect(completeness).toEqual({
      isComplete: true,
      unassembledParts: [],
      absentTexts: [],
    });
    expect(hour.office).toMatchObject({
      date: '2026-10-07',
      officeDate: '2026-10-07',
      file: 'Sancti/10-07',
    });
    const listTexts = (parts: ComposedHour['parts']) =>
      parts.flatMap(({ blocks }) =>
        blocks.flatMap(({ items }) => items.map((item) => ('text' in item ? item.text : null))),
      );
    expect(listTexts(hour.parts)).toEqual(['Textus sextus.', 'Oratio ficta.']);
    expect(listTexts(read('--structure').hour.parts)).toEqual([null, null]);
  });

  test('--priest arrive au moteur : la prière qui en dépend change, en texte et en JSON', () => {
    const special = { domain: 'horas', file: 'Sancti/10-07', section: 'Special Completorium' } as const;
    const prayers = { domain: 'horas', file: 'Psalterium/Common/Prayers', section: 'Dominus' } as const;
    const data = createMemoryEngineData([
      ...MEMORY_HOUR_TEXTS.filter(({ section }) => section !== special.section),
      { ...special, text: '#Oratio\n&Dominus_vobiscum' },
      { ...prayers, text: 'Sacerdos.\nRespondet.\nLaicus.\nRespondet laico.\nPost preces.' },
    ]);
    const runPrayer = (...args: string[]) =>
      runCommandLine(['hour', '2026-10-07', 'compline', ...args], createMemoryEnvironment(data)).stdout;
    expect(runPrayer()).toMatch(/\nLaicus\.\nRespondet laico\.\n/u);
    expect(runPrayer('--priest')).toMatch(/\nSacerdos\.\nRespondet\.\n/u);
    expect(runPrayer('--priest', '--json')).toContain('Sacerdos.');
    expect(runPrayer('--priest') + runPrayer('--priest', '--json')).not.toContain('Laicus');
  });

  describe('--little-office', () => {
    /** Lance les Complies du 7 octobre, dont la base en mémoire a aussi le Petit Office. */
    const runCompline = (...args: string[]) => {
      const opened = createMemoryEngineData([...MEMORY_HOUR_TEXTS, ...MEMORY_LITTLE_OFFICE_TEXTS]);
      const result = runCommandLine(
        ['hour', '2026-10-07', 'compline', ...args],
        createMemoryEnvironment(opened),
      );
      expect([result.exitCode, result.stderr]).toEqual([EXIT_CODES.success, '']);
      return result.stdout;
    };

    test('le Petit Office, ses textes et eux seuls ; sans l’option, l’office du jour', () => {
      const littleOffice = runCompline('--little-office');
      expect(littleOffice).toContain(
        "\nOffice de l'heure : Petit Office de la Sainte Vierge (Commune/C12)\nCôté de l'office du jour : 3 ",
      );
      expect(littleOffice).toContain('\nTextus parvus.\n');
      expect(littleOffice).not.toMatch(/Textus sextus|Festum fictum|^(Mémoires|Couleur|Office concurrent)/mu);
      const day = runCompline();
      expect(day).toContain("\nOffice de l'heure : Festum fictum primum");
      expect(day).toContain('\nTextus sextus.\n');
      expect(day).not.toMatch(/Petit Office|Textus parvus/u);
    });

    test('--explain, --structure, --priest et --json comme pour l’office du jour', () => {
      const explained = runCompline('--little-office', '--explain', '--structure');
      expect(explained).toMatch(/\nExplication \(office de l'heure\) :\n {2}1\. Petit Office/u);
      expect(explained).toContain('Règle propre à Divinum Officium.');
      expect(explained).not.toContain('Textus parvus');
      expect(runCompline('--little-office')).toMatch(/\nLaicus\.\nRespondet laico\.\n/u);
      expect(runCompline('--little-office', '--priest')).toMatch(/\nSacerdos\.\nRespondet\.\n/u);
      const json = JSON.parse(runCompline('--little-office', '--json')) as HourJson;
      expect([json.isComplete, json.hour.office]).toMatchObject([
        true,
        { kind: 'little-office', date: '2026-10-07', file: 'Commune/C12' },
      ]);
      expect(json.hour.office).not.toHaveProperty('commemorations');
    });

    test('formulaire absent de la base : code 1, dit en français', () => {
      const missing = runHour('2026-10-07', 'compline', '--little-office');
      expect(missing).toMatchObject({ exitCode: EXIT_CODES.computationError, stdout: '' });
      expect(missing.stderr).toBe(
        "Erreur du calcul : Petit Office : la base n'a pas le formulaire Commune/C12.\n",
      );
      expect(missing.environment.opened.closeCount()).toBe(1);
    });
  });

  test('hors des années comparées : dit, comme pour day', () => {
    expect(runHour('2051-10-07', 'compline').stdout).toContain(`\n${NOT_COMPARED_LINE}\n`);
    expect(runHour('2026-10-07', 'compline').stdout).not.toContain(NOT_COMPARED_LINE);
  });

  test('gabarit absent, ou soir du dernier jour accepté : code 1, base fermée', () => {
    const missing = runHour('2026-10-07', 'terce');
    expect(missing).toMatchObject({ exitCode: EXIT_CODES.computationError, stdout: '' });
    expect(missing.stderr).toBe('Erreur du calcul : Gabarit absent ou vide : Ordinarium/Minor.\n');
    expect(missing.environment.opened.closeCount()).toBe(1);
    const last = runHour('4099-12-31', 'compline');
    expect(last).toMatchObject({ exitCode: EXIT_CODES.computationError, stdout: '' });
    expect(last.stderr).toMatch(/^Erreur du calcul : Date non acceptée : 4100-1-1/u);
  });

  test('base absente : code 3', () => {
    const result = runCommandLine(['hour', '2026-10-07', 'compline'], createUnavailableEnvironment());
    expect(result).toMatchObject({ exitCode: EXIT_CODES.databaseUnavailable, stdout: '' });
    expect(result.stderr).toMatch(/npm run contenu:construire/u);
  });
});

describe('registre lu tel qu’il est', () => {
  // L'état attendu est lu dans le registre : une réponse du propriétaire le change, jamais ce test.
  const titles = { provisional: 'Décision à valider', pending: 'Décision en attente', decided: null };
  test.each([
    ['day', '2026-12-13', 'roseVestments'],
    ['mass', '2026-10-07', 'credoSecondClassFeasts'],
    ['mass', '2026-11-17', 'massNumbersShown'],
  ] as const)('%s %s : bloc de %s selon son état, aucun si elle est décidée', (command, date, id) => {
    const lines = run(command, date).stdout.split('\n');
    const found = lines.filter((line) => /^Décision [^:]+ : /u.test(line) && line.includes(` : ${id} (`));
    const expected = titles[getRubricDecision(id).status.state];
    expect(found.map((line) => line.split(' : ')[0])).toEqual(expected === null ? [] : [expected]);
  });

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
  const flags = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];
  const runCli = (args: readonly string[], options: Pick<SpawnSyncOptions, 'cwd' | 'env'> = {}) =>
    spawnSync(process.execPath, [...flags, cliPath, ...args], { ...options, encoding: 'utf8' });

  test(
    's’exécute avec Node en retirant les types : aide, code 0',
    () => {
      const help = runCli(['--help']);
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
        const absent = runCli(['day', '2026-10-07', '--db', join(folder, 'absente.sqlite')]);
        expect(absent.status).toBe(EXIT_CODES.databaseUnavailable);
        expect(absent.stderr).toMatch(/^Base de contenu absente : .*absente\.sqlite\./u);
        const wrongDate = runCli(['day', '2026-13-01']);
        expect(wrongDate.status).toBe(EXIT_CODES.usageError);
      } finally {
        rmSync(folder, { recursive: true, force: true });
      }
    },
    SPAWN_TIMEOUT,
  );

  // « npm start -w » lance la commande dans le dossier du paquet et pose INIT_CWD : sans lui, un chemin
  // relatif de --db serait cherché dans ce paquet. INIT_CWD est ôté ou posé : npm l'a posé ici aussi.
  test(
    '--db relatif : lu depuis INIT_CWD, sinon depuis le dossier courant',
    () => {
      const caller = realpathSync.native(mkdtempSync(join(tmpdir(), 'liturgy-cli-')));
      const args = ['day', '2026-10-07', '--db', 'absente.sqlite'];
      const env = { ...process.env };
      delete env.INIT_CWD;
      const packageFolder = dirname(dirname(cliPath));
      try {
        const underNpm = runCli(args, { cwd: packageFolder, env: { ...env, INIT_CWD: caller } });
        const direct = runCli(args, { cwd: caller, env });
        for (const result of [underNpm, direct]) {
          expect(result.status).toBe(EXIT_CODES.databaseUnavailable);
          expect(result.stderr).toContain(join(caller, 'absente.sqlite'));
        }
      } finally {
        rmSync(caller, { recursive: true, force: true });
      }
    },
    SPAWN_TIMEOUT,
  );
});
