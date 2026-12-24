// Ligne de commande sur la base publique (lot P16) : chaque jour de 2026, `day --explain` et
// `mass --explain --structure` rendent le code 0, sans paramètre de phrase laissé tel quel ni valeur
// « undefined » ou « null » ; puis les sorties que le plan de P16 donne à vérifier, et l'en-tête entier de
// jours qui séparent ses champs (relecture de la fusion de P15 et P16). Une réponse du propriétaire ne
// change rien à ces attentes : politique ou option donnée par la commande, état d'une entrée donné par le
// test (`overlayRegisterStates`). Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  convertDayOfYearToDate,
  countDaysInYear,
  formatCivilDate,
  type RubricDecisionStatus,
} from '@vigilia/liturgy-engine';
import { EXIT_CODES, runCommandLine, type CommandEnvironment, type OpenedEngineData } from '../src/index.ts';

const forcedStates = vi.hoisted(() => new Map<string, RubricDecisionStatus>());
vi.mock('@vigilia/liturgy-engine', async (importOriginal) => {
  const { overlayRegisterStates } = await import('../test/support/register-state.ts');
  return overlayRegisterStates(await importOriginal(), forcedStates);
});
beforeEach(() => forcedStates.clear());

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
    forcedStates.set('holyNameSundayJanuary5Commemoration', { state: 'pending' });
    forcedStates.set('holyNamePlacement', { state: 'provisional', option: 'do' });
    const result = run('day', '2025-01-05', '--explain', '--policy', 'written-rubrics');
    expect(result.stdout).toContain(
      'Décision en attente : holyNameSundayJanuary5Commemoration (question ouverte au propriétaire)',
    );
    expect(result.stdout).toContain(
      'Décision holyNamePlacement : option do (provisoire, à valider par le propriétaire).',
    );
  });

  test('day 2049-03-09 : office de la férie, note du Code sans --explain', () => {
    const day = run('day', '2049-03-09');
    expect(day.stdout).toContain(
      'Office : Feria Tertia infra Hebdomadam I in Quadragesima (Tempora/Quad1-2)',
    );
    expect(day.stdout).toMatch(/\nTableau des préséances \(CR n\. 91\) : /u);
    expect(day.stdout).toMatch(/\nNuméros du Code des rubriques \(CR\) : .*à vérifier\.\n$/u);
  });

  test('mass 2049-03-09 : bloc de massPrecedenceRanks, titre sans « appliquée » sous une autre politique', () => {
    const title =
      'Décision à valider : massPrecedenceRanks (lecture des rubriques écrites : option office-ranks, réglage courant provisoire ; à valider par le propriétaire)';
    forcedStates.set('massPrecedenceRanks', { state: 'provisional', option: 'office-ranks' });
    const written = run('mass', '2049-03-09', '--structure', '--policy', 'written-rubrics');
    expect(written.stdout).toContain(`\n${title}\n`);
    expect(written.stdout).toContain('  Option prise (politique written-rubrics) : office-ranks (');
    const underDo = run('mass', '2049-03-09', '--structure', '--policy', 'divinum-officium');
    expect(underDo.stdout).toContain(`\n${title}\n`);
    expect(underDo.stdout).toContain('  Option prise (politique divinum-officium) : do (');
  });

  test('mass 2020-05-20 : bloc d’une décision née de la composition des propres', () => {
    // La secrète n'a pas la mémoire de la collecte : question lue par composeMass, pas par le plan.
    forcedStates.set('secretPostcommunionCommemorations', { state: 'pending' });
    const result = run('mass', '2020-05-20', '--structure', '--policy', 'divinum-officium');
    expect(result.stdout).toContain(
      '\nDécision en attente : secretPostcommunionCommemorations (question ouverte au propriétaire)\n',
    );
    expect(result.stdout).toMatch(/\n {2}Autre issue : same-as-collect \(.*; issue : Sancti\/05-20\.\n/u);
  });

  test('mass 2023-05-18 --rubric papalCoronationAnniversary=may-18-with-impediments : omise, option imposée', () => {
    forcedStates.set('papalCoronationAnniversary', { state: 'provisional', option: 'configured' });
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

/** Ligne de la politique, la même dans chaque en-tête : elle fixe chaque option, sauf `--rubric`. */
const POLICY_LINE =
  'Politique : written-rubrics (lecture des rubriques écrites là où elle existe, Divinum Officium ailleurs).';
const NO_CORONATION = "  Oraison de l'anniversaire du couronnement : omise";

/** En-tête d'une messe : arguments de `mass`, puis chaque ligne d'avant les propres (politique ôtée). */
type MassHeader = readonly [args: readonly string[], lines: readonly string[]];

/**
 * En-têtes de messe. Valeurs confrontées une à une à l'oracle de DO le 23 décembre 2026 (temporal,
 * nombre de messes, nom, fichier, titre, couleur ramenée, Gloria, Credo, parties ajoutées, préface,
 * Communicantes, Hanc igitur, mémoires, renvoi, dernier Évangile). Deux écarts, dus chacun à une lecture
 * écrite : Propagation jointe au lieu d'une mémoire (24 octobre 2021), mémoire des litanies (27 avril
 * 2038). Les parties de la couleur (Rameaux, Vendredi et Samedi saints) n'ont pas d'équivalent chez DO.
 */
const MASS_HEADERS: readonly MassHeader[] = [
  [
    ['2020-05-20'],
    [
      'Messe du jour : mercredi 20 mai 2020 (2020-05-20)',
      'Temporal de la messe : Pasc5-3',
      'Messes du jour : 1 (montrée par défaut : messe 1)',
      '',
      'Messe 1 : In Vigilia Ascensionis (Tempora/Pasc5-3)',
      '  Couleur : blanc',
      '  Gloria : oui. Credo : non.',
      '  Préface : Pasch. Communicantes : C-common1962. Hanc igitur : ordinaire.',
      '  Mémoires : Sancti/05-20 (S. Bernardini Senensis Confessoris)',
      NO_CORONATION,
      '  Renvoi : ite. Dernier Évangile : Initium.',
    ],
  ],
  [
    ['2021-10-24'],
    [
      'Messe du jour : dimanche 24 octobre 2021 (2021-10-24)',
      'Temporal de la messe : Pent22-0',
      'Messes du jour : 1 (montrée par défaut : messe 1)',
      '',
      'Messe 1 : Dominica XXII Post Pentecosten IV. Octobris (Tempora/Pent22-0)',
      '  Couleur : vert',
      '  Gloria : oui. Credo : oui.',
      '  Préface : Trinitate. Communicantes : C-common1962. Hanc igitur : ordinaire.',
      '  Mémoires : aucune',
      NO_CORONATION,
      '  Oraison de la Propagation de la foi : sub-unica',
      '  Renvoi : ite. Dernier Évangile : Initium.',
    ],
  ],
  [
    ['2026-12-25', '--mass-number', '2'],
    [
      'Messe du jour : vendredi 25 décembre 2026 (2026-12-25)',
      'Temporal de la messe : Nat25',
      'Messes du jour : 3 (montrée par défaut : messe 1)',
      '',
      'Messe 2 : In Nativitatis Domini in aurora (Sancti/12-25m2)',
      '  Nom de la messe : missa secunda',
      '  Couleur : blanc',
      '  Gloria : oui. Credo : oui.',
      '  Préface : Nat. Communicantes : C-Nat1962. Hanc igitur : ordinaire.',
      '  Mémoires : Sancti/12-25#Commemoratio',
      NO_CORONATION,
      '  Renvoi : ite. Dernier Évangile : Initium.',
    ],
  ],
  [
    ['2026-04-05'],
    [
      'Messe du jour : dimanche 5 avril 2026 (2026-04-05)',
      'Temporal de la messe : Pasc0-0',
      'Messes du jour : 1 (montrée par défaut : messe 1)',
      '',
      'Messe 1 : Dominica Resurrectionis (Tempora/Pasc0-0)',
      '  Couleur : blanc',
      '  Gloria : oui. Credo : oui.',
      '  Préface : Pasch. Communicantes : C-Pasc1962. Hanc igitur : H-Pent.',
      '  Mémoires : aucune',
      NO_CORONATION,
      '  Renvoi : ite-alleluia. Dernier Évangile : Initium.',
    ],
  ],
  [
    ['2026-04-02', '--mass-number', '2'],
    [
      'Messe du jour : jeudi 2 avril 2026 (2026-04-02)',
      'Temporal de la messe : Quad6-4',
      'Messes du jour : 2 (montrée par défaut : messe 1)',
      '',
      'Messe 2 : Feria Quinta in Cœna Domini (Tempora/Quad6-4rm2)',
      '  Nom de la messe : missa in coena Domini',
      '  Couleur : blanc',
      '  Gloria : oui. Credo : non.',
      "  Parties ajoutées : [Post Missam] après l'Ordo",
      '  Préface : Quad5. Communicantes : winner:Communicantes. Hanc igitur : winner:Communicantes.',
      '  Mémoires : aucune',
      NO_CORONATION,
      '  Renvoi : benedicamus. Dernier Évangile : aucun.',
    ],
  ],
  [
    ['2026-03-29'],
    [
      'Messe du jour : dimanche 29 mars 2026 (2026-03-29)',
      'Temporal de la messe : Quad6-0',
      'Messes du jour : 1 (montrée par défaut : messe 1)',
      '',
      'Messe 1 : Dominica II Passionis seu in Palmis (Tempora/Quad6-0r)',
      '  Couleur : violet (bénédiction et procession des rameaux : rouge ; messe : violet)',
      '  Gloria : non. Credo : oui.',
      "  Parties ajoutées : [Prelude] avant l'Ordo",
      '  Préface : Quad5. Communicantes : C-common1962. Hanc igitur : ordinaire.',
      '  Mémoires : aucune',
      NO_CORONATION,
      '  Renvoi : ite. Dernier Évangile : aucun.',
    ],
  ],
  [
    ['2026-04-03'],
    [
      'Messe du jour : vendredi 3 avril 2026 (2026-04-03)',
      'Temporal de la messe : Quad6-5',
      'Messes du jour : 1 (montrée par défaut : messe 1)',
      '',
      'Messe 1 : Feria Sexta in Passione et Morte Domini (Tempora/Quad6-5r)',
      '  Couleur : noir (action liturgique : noir ; communion : violet)',
      "  Règle « Full text » : la section [Prelude] du formulaire tient lieu de l'Ordo. Gloria, Credo, préface, mémoires, renvoi et dernier Évangile ne sont pas calculés : s'il y en a, ils sont dans le texte de [Prelude].",
    ],
  ],
  [
    ['2026-04-04', '--rubric', 'easterVigilMassColor=do'],
    [
      'Messe du jour : samedi 4 avril 2026 (2026-04-04)',
      'Temporal de la messe : Quad6-6',
      'Messes du jour : 1 (montrée par défaut : messe 1)',
      'Options imposées : easterVigilMassColor=do.',
      '',
      'Messe 1 : Sabbato Sancto (Tempora/Quad6-6r)',
      '  Couleur : violet (rites avant la messe, hors Exsultet et promesses : violet ; Exsultet : blanc ; promesses du baptême : blanc ; messe : blanc)',
      "  Règle « Full text » : la section [Prelude] du formulaire tient lieu de l'Ordo. Gloria, Credo, préface, mémoires, renvoi et dernier Évangile ne sont pas calculés : s'il y en a, ils sont dans le texte de [Prelude].",
    ],
  ],
  [
    ['2026-11-02'],
    [
      'Messe du jour : lundi 2 novembre 2026 (2026-11-02)',
      'Temporal de la messe : Pent23-1',
      'Messes du jour : 3 (montrée par défaut : messe 1)',
      '',
      'Messe 1 : In Commemoratione Omnium Fidelium Defunctorum Ad primam Missam (Sancti/11-02m1)',
      '  Nom de la messe : 1',
      '  Couleur : noir',
      '  Gloria : non. Credo : non.',
      '  Préface : Defunctorum. Communicantes : C-common1962. Hanc igitur : ordinaire.',
      '  Mémoires : aucune',
      NO_CORONATION,
      '  Renvoi : requiescant. Dernier Évangile : Initium.',
    ],
  ],
  [
    ['2038-04-27'],
    [
      'Messe du jour : mardi 27 avril 2038 (2038-04-27)',
      'Temporal de la messe : Pasc0-2',
      'Messes du jour : 1 (montrée par défaut : messe 1)',
      '',
      'Messe 1 : Die III infra octavam Paschæ (Tempora/Pasc0-2)',
      '  Couleur : blanc',
      '  Gloria : oui. Credo : oui.',
      '  Préface : Pasch. Communicantes : C-Pasc1962. Hanc igitur : H-Pent.',
      '  Mémoires : litaniae-majores',
      NO_CORONATION,
      '  Renvoi : ite-alleluia. Dernier Évangile : Initium.',
    ],
  ],
];

/**
 * En-têtes de l'office : date, puis temporal, office, classe, couleur et mémoires de Laudes. Confrontés à
 * l'oracle le même jour ; un écart, dû à une lecture écrite : violet ou rose le 13 décembre 2026.
 */
const DAY_HEADERS: readonly (readonly [string, readonly string[]])[] = [
  [
    '2026-10-07',
    [
      'Jour : mercredi 7 octobre 2026 (2026-10-07)',
      'Temps liturgique : temps « per annum » (après la Pentecôte)',
      'Temporal : Pent19-3 (Feria Quarta infra Hebdomadam XIX post Octavam Pentecostes I. Octobris)',
      'Office : Beatæ Mariæ Virginis a Rosario (Sancti/10-07)',
      'Classe : II. classis',
      "Couleur de l'office : blanc",
      'Mémoires de Laudes : Sancti/10-07t (S. Marci Papæ Confessoris)',
    ],
  ],
  [
    '2026-12-25',
    [
      'Jour : vendredi 25 décembre 2026 (2026-12-25)',
      'Temps liturgique : temps de Noël',
      'Temporal : Nat25',
      'Office : In Nativitate Domini (Sancti/12-25)',
      'Classe : I. classis',
      "Couleur de l'office : blanc",
      'Mémoires de Laudes : aucune',
    ],
  ],
  [
    '2026-12-13',
    [
      'Jour : dimanche 13 décembre 2026 (2026-12-13)',
      'Temps liturgique : Avent',
      'Temporal : Adv3-0 (Dominica III Adventus)',
      'Office : Dominica III Adventus (Tempora/Adv3-0)',
      'Classe : I. classis',
      "Couleur de l'office : violet ou rose",
      'Mémoires de Laudes : aucune',
    ],
  ],
  [
    '2049-03-09',
    [
      'Jour : mardi 9 mars 2049 (2049-03-09)',
      'Temps liturgique : Carême',
      'Temporal : Quad1-2 (Feria Tertia infra Hebdomadam I in Quadragesima)',
      'Office : Feria Tertia infra Hebdomadam I in Quadragesima (Tempora/Quad1-2)',
      'Classe : III. classis',
      "Couleur de l'office : violet",
      'Mémoires de Laudes : Sancti/03-09 (S. Franciscæ Romanæ Viduæ)',
    ],
  ],
  [
    '2038-04-27',
    [
      'Jour : mardi 27 avril 2038 (2038-04-27)',
      'Temps liturgique : temps pascal',
      'Temporal : Pasc0-2 (Die III infra octavam Paschæ)',
      'Office : Die III infra octavam Paschæ (Tempora/Pasc0-2)',
      'Classe : Dies Octavæ I. classis',
      "Couleur de l'office : blanc",
      'Mémoires de Laudes : aucune',
    ],
  ],
];

describe('parties ajoutées, à leur place', () => {
  /** Titres des sections montrées, dans l'ordre. */
  const listTitles = (output: string) => [...output.matchAll(/^\[([\w ]+)\]$/gmu)].map((match) => match[1]);

  test.each([
    ['2026-02-02', '1', 'Sancti/02-02'],
    ['2026-02-18', '1', 'Tempora/Quadp3-3'],
    ['2026-03-29', '1', 'Tempora/Quad6-0r'],
    ['2026-04-02', '1', 'Tempora/Quad6-4rm1'],
  ])('mass %s, messe %s : [Prelude] de %s, puis les dix sections', (date, massNumber, file) => {
    const result = run('mass', date, '--mass-number', massNumber, '--structure');
    const titles = listTitles(result.stdout);
    expect(titles).toHaveLength(11);
    expect(titles.slice(0, 2)).toEqual(['Prelude', 'Introitus']);
    expect(result.stdout).toContain(`\n[Prelude]\nSources : missa/${file} [Prelude]\n\n[Introitus]\n`);
  });

  test('mass 2026-04-02, messe 2 : les dix sections, puis [Post Missam]', () => {
    const result = run('mass', '2026-04-02', '--mass-number', '2', '--structure');
    const titles = listTitles(result.stdout);
    expect(titles).toHaveLength(11);
    expect(titles.slice(9)).toEqual(['Postcommunio', 'Post Missam']);
    expect(result.stdout).toContain('\n[Post Missam]\nSources : missa/Tempora/Quad6-4rm2 [Post Missam]\n');
  });

  test.each([
    ['2026-04-03', 'Tempora/Quad6-5r', 42_000],
    ['2026-04-04', 'Tempora/Quad6-6r', 69_000],
  ])('mass %s : le texte entier de [Prelude], aucune section de l’Ordo', (date, file, minimum) => {
    const bare = run('mass', date, '--structure').stdout;
    expect(listTitles(bare)).toEqual(['Prelude']);
    expect(bare).toContain(
      `\n[Prelude]\nSources : missa/${file} [Prelude]\n\nPropres de la messe 1 : aucune section de l'Ordo`,
    );
    const full = run('mass', date).stdout;
    expect(full.length - bare.length).toBeGreaterThan(minimum);
    expect(full).not.toContain('⟦manquant');
  });

  test.each([
    ['2026-04-03', false],
    ['2026-04-04', true],
  ])('mass %s : Gloria jamais dit « omis » ; son titre dans [Prelude] : %s', (date, hasGloria) => {
    // Vigile pascale : CR n. 431c (à vérifier) prescrit le Gloria, et [Prelude] le contient.
    const result = run('mass', date, '--explain').stdout;
    expect(/^!!Gloria$/mu.test(result)).toBe(hasGloria);
    expect(result).not.toMatch(/(?:Gloria|Credo) (?::|dit|omis)/u);
  });
});

describe('en-tête entier, sous la politique written-rubrics', () => {
  test.each(MASS_HEADERS)('mass %j', (args, expected) => {
    const result = run('mass', ...args, '--structure', '--policy', 'written-rubrics');
    expect(result.exitCode).toBe(EXIT_CODES.success);
    const lines = result.stdout.split('\n');
    const end = lines.findIndex((line) => line === '[Introitus]' || line === '[Prelude]');
    const [day, temporal, count, ...mass] = expected;
    expect(lines.slice(0, end - 1)).toEqual([day, temporal, count, POLICY_LINE, ...mass]);
  });

  test.each(DAY_HEADERS)('day %s', (date, expected) => {
    const result = run('day', date, '--policy', 'written-rubrics');
    expect(result.exitCode).toBe(EXIT_CODES.success);
    const lines = result.stdout.split('\n');
    const isPrecedence = (line: string) => line.startsWith('Tableau des préséances (CR n. 91) : n° ');
    expect(lines.findIndex(isPrecedence)).toBe(5);
    const header = lines.slice(0, lines.indexOf(''));
    expect(header.filter((line) => !isPrecedence(line))).toEqual([...expected, POLICY_LINE]);
  });
});
