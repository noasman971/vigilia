// Tests de la base publique construite (npm run test:contenu), au schéma courant (ADR 0007 ; schéma 2 :
// ADR 0008, section 4.4).
// Ils exigent content/build/public.sqlite : sans elle, ce fichier échoue avec un message qui dit
// comment la construire.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';
import { afterAll, describe, expect, test } from 'vitest';
import {
  CONTENT_DATABASE_SCHEMA_VERSION,
  CONTENT_METADATA_NAMES,
  PUBLISHABLE_RIGHTS_STATUSES,
  type TextDomain,
} from '@vigilia/content-schema';
import { processConditionalLines } from '@vigilia/liturgy-engine';
import { matchExclusionRule } from '../src/content-exclusions.ts';
import { computeContentFingerprint } from '../src/content-fingerprint.ts';
import { readDivinumOfficiumConfig } from '../src/divinum-officium.ts';
import { checkTextLanguage } from '../src/language-check.ts';
import {
  describeCalendarEntryKey,
  describeTextKey,
  readLanguageCheckExceptions,
} from '../src/language-check-exceptions.ts';
import { DEFAULT_CONTENT_PATHS } from '../src/paths.ts';

/**
 * Chiffres de la construction au commit épinglé de Divinum Officium, après le tri de l'ADR 0007.
 * Phase 0 : 36 982 textes latins, dont 205 dépendant du jour. La comparaison de non-régression
 * (npm run contenu:non-regression) explique chaque texte retiré par une règle d'exclusion.
 * 327 dépendant du jour : 200 avant les renvois gardés, puis 84 textes dont le renvoi vise une section
 * à variantes (35) ou que le commun pascal change (49) (ADR 0007, section 2.5), puis 20 textes dont le
 * renvoi est résolu à l'affichage (getrefs) : 8 de Tempora/Bavaria/Passaviensis vers « Octava », et 12
 * sections [Commemoratio…] dont le renvoi « …:Oratio » donne antienne, verset et oraison ; puis 23
 * textes de l'office qui gardent un renvoi de domaine (ADR 0008, section 4.5 : 24 textes, dont
 * C12N [Special Completorium], déjà dépendant du jour ; EXPECTED_DOMAIN_REFERENCE_TEXTS) ; puis 138
 * sections héritées que la messe hérite d'un autre texte (EXPECTED_INHERITED_DOMAIN_REFERENCES) ; puis
 * les six gabarits des heures, bruts, conditions gardées (EXPECTED_HOUR_TEMPLATE_FINGERPRINTS, phase 5).
 */
const EXPECTED_LATIN_TEXT_COUNT = 36_667;
const EXPECTED_DAY_DEPENDENT_LATIN_TEXT_COUNT = 471;
/**
 * Gabarits des heures : empreinte SHA-256 de chaque fichier `web/www/horas/Ordinarium/<Heure>.txt` au
 * commit épinglé. La base garde le texte sans son dernier saut de ligne : le remettre rend le fichier,
 * octet pour octet. Aucune copie de Divinum Officium n'est donc nécessaire ici.
 */
const EXPECTED_HOUR_TEMPLATE_FINGERPRINTS: Record<string, string> = {
  Completorium: 'da85dc43d25c881b17285b210ced7cf2645cf3474efae2f54c0d473797cddc4f',
  Laudes: '4172699fa75562c1839694a3813190a70eca7c25cd8fe134234aebd32c898536',
  Matutinum: 'a44118fb7dc20ab573e913ec06f066dae891051083be7a607063e6c8f9dc00d0',
  Minor: '8ea65f5059933fa12e13e3279733a19767d8b2b5c0d15abc37a8e0365c60bfcb',
  Prima: '5ea2c8d743d6b15b5a97a73607e56c57df5e38a1c80469c82945084df1e79931',
  Vespera: 'eefeec6e763a8ddc8ac5e6c415f5b8969531976576c40685d19419747c4466d3',
};
/**
 * Renvois gardés vers un fichier hors de la base : SanctiM/, dans Tempora/Nat07 à Nat12 [Responsory2].
 * Leur cible fait plusieurs lignes : la développer changerait la portée des conditions. En 1960,
 * « (sed rubrica 1960) » les ôte toujours (test « ôtés en 1960 »).
 */
const EXPECTED_KEPT_INCLUSIONS_OUTSIDE_DATABASE = 12;
/**
 * Remplacements du temporal de 1960 : les 25 lignes de `Tabulae/Tempora/Generale.txt` valables pour
 * 1960 dont la clé est un fichier du temporal (ADR 0008, section 4.4). La 26e, « C05-18 », n'est
 * jamais lue par Divinum Officium : notée au rapport, hors de la table.
 */
const EXPECTED_TEMPORAL_SUBSTITUTION_COUNT = 25;
/**
 * Renvois gardés que Divinum Officium résout à l'affichage (getrefs) : 10 vers « Octava » (Passaviensis),
 * 12 vers un objet « …Oratio » (Tempora/Epi1-0, Pasc3-0, Quad5-5Feria… ; Sancti/11-03sec).
 */
const EXPECTED_DISPLAY_RESOLVED_INCLUSIONS = 22;
/**
 * Renvois de domaine (ADR 0008, section 4.5, point 2) : textes de l'office que la messe lit (communs,
 * fichiers absents de la messe : SetupString.pl l. 570-573), dont un renvoi gardé vise un fichier que
 * la messe lit dans son dossier, avec un autre texte qu'à l'office. Liste calculée par la
 * construction (`isDomainDependentInclusion`), recalculée ici depuis la base. 24 textes gardent un
 * renvoi pour son seul domaine (`domainReferences` du rapport) ; 2 gardaient déjà le leur pour getrefs
 * (Tempora/Epi1-0g [Commemoratio], Quad5-5Feriarc [Commemoratio 2]), que la messe développe dans son
 * dossier. Pour la messe du calendrier général : C10b et Sancti/07-16sab [Oratio]. C10n ne sert
 * qu'aux rites cistercien et monastique (SanctiCist/02-02, SanctiM/02-02, dossiers que l'import ne
 * lit pas ; horascommon.pl l. 1724-1729 ne choisit jamais « C10n »). C12, C12N, C12Q : sections de
 * l'office seulement (petit office de la Vierge). Les autres : propres locaux, et
 * Tempora/Quad5-5Feriarc (prévu pour les tables de transfert, cité par aucune au commit épinglé).
 */
const EXPECTED_DOMAIN_REFERENCE_TEXTS = [
  'horas/Commune/C10b [Oratio]',
  'horas/Commune/C10n [Oratio]',
  'horas/Commune/C12 [Oratio Tertia]',
  'horas/Commune/C12 [Special Tertia]',
  'horas/Commune/C12N [Minor final]',
  'horas/Commune/C12N [Oratio 1]',
  'horas/Commune/C12N [Oratio 2]',
  'horas/Commune/C12N [Oratio Tertia]',
  'horas/Commune/C12N [Special Completorium]',
  'horas/Commune/C12N [Special Nona]',
  'horas/Commune/C12N [Special Prima]',
  'horas/Commune/C12N [Special Sexta]',
  'horas/Commune/C12N [Special Tertia]',
  'horas/Commune/C12Q [Oratio Tertia]',
  'horas/Commune/C12Q [Special Tertia]',
  'horas/Sancti/07-16sab [Oratio]',
  'horas/Sancti/Bavaria/Monacensis/09-02 [Rule]',
  'horas/Sancti/Bavaria/Spirensis/08-02o [Name]',
  'horas/Sancti/Bavaria/Spirensis/10-01 [Name]',
  'horas/Sancti/Urbis/06-02-MarcellinusPetrus [Oratio]',
  'horas/Sancti/Urbis/07-29cc [Oratio]',
  'horas/Sancti/Urbis/08-06cc [Name]',
  'horas/Sancti/aliquibus locis/08-22 [Oratio]',
  'horas/Tempora/Epi1-0g [Commemoratio]',
  'horas/Tempora/Quad5-5Feriarc [Commemoratio 2]',
  'horas/Tempora/Quad5-5Feriarc [Oratio 2]',
];
/**
 * Héritages de domaine (ADR 0008, section 4.5, point 2) : section héritée par le préambule
 * (« @Parent ») d'un fichier de l'office que la messe lit, que la messe hérite d'un autre texte, car
 * elle lit le parent dans son dossier (SetupString.pl l. 796-802, puis l. 555 et 570-573). La base
 * garde le renvoi « @Parent:Section » (`findDomainDependentParent`). Par fichier de horas : 138
 * sections dans 89 fichiers (29 [Oratio], 64 [Rule], 25 [Name], 13 [Rank], 7 [Officium]). Propres
 * locaux, et fichiers d'autres versions (1570, DA, M1963, C1951…) : aucun n'est cité pour 1960 par
 * Kalendaria ni par les tables générales de Transfer. Sancti/07-26n (2 de plus) est exclu par une règle.
 */
const EXPECTED_INHERITED_DOMAIN_REFERENCES: Record<string, string[]> = {
  'Commune/Votiva/V4': ['Oratio'],
  'Sancti/10-31v': ['Oratio', 'Rule'],
  'Sancti/10-DP': ['Oratio', 'Rank', 'Rule'],
  'Sancti/12-09-da': ['Rank', 'Rule'],
  'Sancti/Bavaria/03-27': ['Oratio', 'Rank', 'Rule'],
  'Sancti/Bavaria/04-27': ['Name'],
  'Sancti/Bavaria/06-05': ['Oratio'],
  'Sancti/Bavaria/11-05oct': ['Rule'],
  'Sancti/Bavaria/Monacensis/02-06o': ['Rule'],
  'Sancti/Bavaria/Monacensis/02-08': ['Oratio', 'Rank', 'Rule'],
  'Sancti/Bavaria/Monacensis/02-09': ['Name', 'Oratio', 'Rank', 'Rule'],
  'Sancti/Bavaria/Monacensis/04-24': ['Rule'],
  'Sancti/Bavaria/Monacensis/07-08': ['Oratio', 'Rule'],
  'Sancti/Bavaria/Monacensis/09-02': ['Oratio'],
  'Sancti/Bavaria/Monacensis/09-18': ['Rule'],
  'Sancti/Bavaria/Monacensis/11-20': ['Oratio', 'Rule'],
  'Sancti/Bavaria/Monacensis/12-08': ['Oratio', 'Rule'],
  'Sancti/Bavaria/Passaviensis/01-07': ['Rule'],
  'Sancti/Bavaria/Passaviensis/05-05': ['Name', 'Rule'],
  'Sancti/Bavaria/Passaviensis/08-03': ['Oratio', 'Rule'],
  'Sancti/Bavaria/Passaviensis/11-04oct': ['Rule'],
  'Sancti/Bavaria/Passaviensis/11-13': ['Oratio', 'Rule'],
  'Sancti/Bavaria/Passaviensis/11-17': ['Name', 'Rule'],
  'Sancti/Bavaria/Passaviensis/11-26': ['Oratio', 'Rule'],
  'Sancti/Bavaria/Passaviensis/12-26': ['Rule'],
  'Sancti/Bavaria/Ratisbonensis/01-17': ['Rule'],
  'Sancti/Bavaria/Ratisbonensis/10-09t': ['Rule'],
  'Sancti/Bavaria/Ratisbonensis/11-15': ['Oratio'],
  'Sancti/Bavaria/Ratisbonensis/11-17': ['Name', 'Rule'],
  'Sancti/Bavaria/Spirensis/07-20o': ['Officium'],
  'Sancti/Bavaria/Spirensis/07-21': ['Rule'],
  'Sancti/Bavaria/Spirensis/08-15': ['Oratio', 'Rule'],
  'Sancti/Bavaria/Spirensis/08-15t': ['Oratio', 'Rule'],
  'Sancti/Bavaria/Spirensis/10-01': ['Rule'],
  'Sancti/Bavaria/Spirensis/11-19': ['Oratio', 'Rule'],
  'Sancti/Neerlandia/Ultrajectum/11-25': ['Oratio'],
  'Sancti/Quad5-6-Septem': ['Oratio', 'Rank', 'Rule'],
  'Sancti/Urbis/01-05cc': ['Name'],
  'Sancti/Urbis/01-11cc': ['Name'],
  'Sancti/Urbis/01-16': ['Name', 'Rule'],
  'Sancti/Urbis/01-22': ['Rule'],
  'Sancti/Urbis/01-30': ['Rule'],
  'Sancti/Urbis/03-04cc': ['Name'],
  'Sancti/Urbis/04-17': ['Name'],
  'Sancti/Urbis/04-22': ['Officium', 'Rule'],
  'Sancti/Urbis/04-26': ['Rule'],
  'Sancti/Urbis/04-30': ['Oratio'],
  'Sancti/Urbis/05-03': ['Oratio', 'Rank', 'Rule'],
  'Sancti/Urbis/05-25o': ['Name'],
  'Sancti/Urbis/05-27o': ['Name'],
  'Sancti/Urbis/05-29': ['Oratio', 'Rule'],
  'Sancti/Urbis/05-30': ['Name'],
  'Sancti/Urbis/06-20': ['Name'],
  'Sancti/Urbis/06-28t': ['Name', 'Rule'],
  'Sancti/Urbis/06-29': ['Rule'],
  'Sancti/Urbis/06-30octt': ['Officium'],
  'Sancti/Urbis/07-01oct': ['Rule'],
  'Sancti/Urbis/07-03': ['Name', 'Rule'],
  'Sancti/Urbis/07-03oct': ['Rule'],
  'Sancti/Urbis/07-04oct': ['Rule'],
  'Sancti/Urbis/07-05oct': ['Rule'],
  'Sancti/Urbis/07-11': ['Name'],
  'Sancti/Urbis/07-13': ['Name', 'Rule'],
  'Sancti/Urbis/07-28': ['Rule'],
  'Sancti/Urbis/08-02o': ['Name'],
  'Sancti/Urbis/08-06': ['Oratio', 'Rule'],
  'Sancti/Urbis/08-13octT': ['Oratio'],
  'Sancti/Urbis/08-26': ['Name'],
  'Sancti/Urbis/09-01': ['Name', 'Rank', 'Rule'],
  'Sancti/Urbis/09-23': ['Name', 'Rule'],
  'Sancti/Urbis/10-14': ['Rule'],
  'Sancti/Urbis/11-09': ['Rule'],
  'Sancti/Urbis/11-12': ['Name', 'Officium', 'Rule'],
  'Sancti/Urbis/12-09bmv': ['Rank'],
  'Sancti/Urbis/12-10o': ['Name'],
  'Sancti/Urbis/12-11': ['Rule'],
  'Sancti/Urbis/12-16': ['Name', 'Rule'],
  'Sancti/aliquibus locis/10-11': ['Oratio'],
  'Sancti/aliquibus locis/10-24': ['Rule'],
  'Sancti/aliquibus locis/Quad4-5-SanguisDNJC': ['Oratio', 'Rule'],
  'Tempora/Bavaria/Passaviensis/Nat1-0': ['Rule'],
  'Tempora/Bavaria/Passaviensis/Nat29': ['Officium', 'Rank', 'Rule'],
  'Tempora/Bavaria/Passaviensis/Nat30': ['Officium', 'Rank', 'Rule'],
  'Tempora/Bavaria/Passaviensis/Nat31': ['Officium', 'Rank', 'Rule'],
  'Tempora/Epi1-0g': ['Rule'],
  'Tempora/Nat2-0r': ['Oratio'],
  'Tempora/Pent04-4o': ['Rule'],
  'Tempora/Quad2-0t': ['Rule'],
  'Tempora/XPRex': ['Oratio', 'Rank', 'Rule'],
};
const EXPECTED_CALENDAR_DAY_COUNT = 280;
const EXPECTED_CALENDAR_ENTRY_COUNT = 336;

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
afterAll(() => database.close());

const config = readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig);

function readRow(sql: string, ...parameters: string[]): Record<string, SQLOutputValue> | undefined {
  return database.prepare(sql).get(...parameters);
}

function countRows(sql: string, ...parameters: string[]): number {
  return Number(readRow(sql, ...parameters)?.n);
}

function readLatinText(domain: string, file: string, section: string): string {
  const row = readRow(
    "SELECT content FROM texts WHERE domain=? AND file=? AND section=? AND language='la'",
    domain,
    file,
    section,
  );
  return String(row?.content);
}

function readMetadata(): Map<string, string> {
  const rows = database.prepare('SELECT name, value FROM metadata').all();
  return new Map(rows.map((row) => [String(row.name), String(row.value)]));
}

type StoredTextKey = {
  domain: TextDomain;
  file: string;
  section: string;
  variantCondition: string;
  language: string;
};

function readTexts(): (StoredTextKey & { content: string; isDayDependent: boolean })[] {
  return database
    .prepare(
      'SELECT domain, file, section, variant_condition, language, is_day_dependent, content FROM texts',
    )
    .all()
    .map((row) => ({
      domain: String(row.domain) as TextDomain,
      file: String(row.file),
      section: String(row.section),
      variantCondition: String(row.variant_condition),
      language: String(row.language),
      isDayDependent: Number(row.is_day_dependent) === 1,
      content: String(row.content),
    }));
}

type StoredText = ReturnType<typeof readTexts>[number];

/**
 * Renvoi gardé (ADR 0007, section 2.5) : « @Fichier:Section[:substitutions] », ou le même après une
 * condition (« (feria 2) @:Feria2 Ant 2 »). Groupes : fichier, section.
 */
const KEPT_INCLUSION_PATTERN = /^(?:\([^)]*\)\s*)?@([^\n:]*)(?::([^\n:]*))?/;

/** Valeurs du sujet « feria » de Divinum Officium (SetupString.pl : `$dayofweek + 1`). */
const WEEKDAY_VALUES = ['1', '2', '3', '4', '5', '6', '7'];

/** Indices de l'heure que getrefs essaie (orationes.pl, l. 997-1002). */
const GETREFS_HOUR_INDICES = [1, 2, 3];

/** Renvoi gardé, sa cible résolue : fichier et section du texte quand le renvoi les omet. */
type KeptInclusion = { text: StoredText; line: string; file: string; section: string };

/**
 * Lit un renvoi gardé. Un « @:Section » vise le fichier de la ligne, comme Divinum Officium après les
 * conditions (`get_loadtime_inclusion`) ; un « @Fichier » vise la section de la ligne.
 */
function parseKeptInclusion(text: StoredText, line: string): KeptInclusion | null {
  const match = KEPT_INCLUSION_PATTERN.exec(line);
  if (!match) return null;
  return { text, line, file: match[1]?.trim() || text.file, section: match[2]?.trim() || text.section };
}

function listKeptInclusions(): KeptInclusion[] {
  return readTexts().flatMap((text) =>
    text.content.split('\n').flatMap((line) => parseKeptInclusion(text, line) ?? []),
  );
}

const OTHER_DOMAIN = { missa: 'horas', horas: 'missa' } as const;

/** Une ligne de `texts` a-t-elle ce fichier (et cette section), dans ce domaine ou dans l'autre ? */
function isStored(domain: TextDomain, file: string, section?: string): boolean {
  const sql = `SELECT count(*) n FROM texts WHERE domain=? AND file=?${section === undefined ? '' : ' AND section=?'}`;
  const parameters = section === undefined ? [file] : [file, section];
  return [domain, OTHER_DOMAIN[domain]].some((candidate) => countRows(sql, candidate, ...parameters) > 0);
}

/**
 * Renvoi que getrefs résout à l'affichage, ligne qui commence par « @ » dans une section
 * [Commemoratio…] de l'office (orationes.pl), écrit avec ou sans son fichier (setupstring_parse_file
 * ancre « @:X » au fichier lu avant getrefs ; `file` est alors celui du texte) : vers « Commemoratio »
 * ou « Octava », absente, le fichier ayant « nom 1 » à « nom 3 » (l. 997-1002) ; ou vers un objet qui
 * contient « oratio », sans « commemoratio » ni « octava », fichier dans la base (l. 1026-1135 :
 * antienne, verset, oraison). Un renvoi écrit après une condition n'est pas compté ici : aucun dans
 * une section [Commemoratio…] au commit épinglé.
 */
function isResolvedByGetrefs({ text, line, file, section }: KeptInclusion): boolean {
  if (text.domain !== 'horas' || !text.section.startsWith('Commemoratio') || !line.startsWith('@')) {
    return false;
  }
  if (/^(?:commemoratio|octava)$/i.test(section)) {
    if (isStored('horas', file, section)) return false;
    return GETREFS_HOUR_INDICES.some((index) => isStored('horas', file, `${section} ${index}`));
  }
  return /oratio/i.test(section) && !/commemoratio|octava/i.test(section) && isStored('horas', file);
}

function describeInclusion({ text, line }: KeptInclusion): string {
  return `${describeTextKey(text)} : ${line}`;
}

/** Domaine où la messe lit un fichier (SetupString.pl l. 570-573), d'après les textes de la base. */
function selectMassDomain(file: string): TextDomain {
  return /C\d/.test(file) || !isStoredInDomain('missa', file) ? 'horas' : 'missa';
}

function isStoredInDomain(domain: TextDomain, file: string): boolean {
  return countRows('SELECT count(*) n FROM texts WHERE domain=? AND file=?', domain, file) > 0;
}

/** Variantes latines d'une section, dans l'ordre de la base ; `null` si la section manque. */
function readLatinVariants(domain: TextDomain, file: string, section: string): string | null {
  const rows = database
    .prepare(
      `SELECT variant_condition, content FROM texts WHERE domain=? AND file=? AND section=? AND language='la'
       ORDER BY position, variant_condition`,
    )
    .all(domain, file, section);
  return rows.length ? JSON.stringify(rows.map((row) => [row.variant_condition, row.content])) : null;
}

/** Longueur maximale d'une chaîne de renvois de domaine lue par `isDomainReference`. */
const MAX_DOMAIN_CHAIN = 4;

/**
 * Renvoi de domaine, lu dans la base : renvoi gardé d'un texte de l'office que la messe lit, vers un
 * fichier que la messe lit dans son dossier, section présente dans les deux domaines avec un autre texte.
 * Vers un fichier que la messe lit aussi dans l'office (chaîne d'héritage : Sancti/Urbis/06-28t hérite de
 * Sancti/Urbis/07-03, qui hérite de Sancti/07-03) : la section visée est elle-même un renvoi de domaine.
 */
function isDomainReference({ text, file, section }: KeptInclusion, depth = 0): boolean {
  if (text.domain !== 'horas' || selectMassDomain(text.file) !== 'horas') return false;
  if (selectMassDomain(file) === 'horas') {
    return depth < MAX_DOMAIN_CHAIN && isStoredDomainReference(file, section, depth);
  }
  const office = readLatinVariants('horas', file, section);
  const mass = readLatinVariants('missa', file, section);
  return office !== null && mass !== null && office !== mass;
}

/** La section de l'office est-elle un seul renvoi de domaine (« @Fichier:Section », rien d'autre) ? */
function isStoredDomainReference(file: string, section: string, depth: number): boolean {
  const rows = database
    .prepare(
      `SELECT variant_condition, is_day_dependent, content FROM texts
       WHERE domain='horas' AND file=? AND section=? AND language='la'`,
    )
    .all(file, section);
  const [row] = rows;
  if (rows.length !== 1 || !row || String(row.content).includes('\n')) return false;
  const text: StoredText = {
    domain: 'horas',
    file,
    section,
    variantCondition: String(row.variant_condition),
    language: 'la',
    isDayDependent: Number(row.is_day_dependent) === 1,
    content: String(row.content),
  };
  const inclusion = parseKeptInclusion(text, text.content);
  return inclusion !== null && isDomainReference(inclusion, depth + 1);
}

/** Textes attendus des héritages de domaine, « horas/fichier [section] ». */
function listExpectedInheritedTexts(): string[] {
  return Object.entries(EXPECTED_INHERITED_DOMAIN_REFERENCES).flatMap(([file, sections]) =>
    sections.map((section) => `horas/${file} [${section}]`),
  );
}

describe('base publique', () => {
  test('schéma courant et métadonnées complètes', () => {
    expect(Number(readRow('PRAGMA user_version')?.user_version)).toBe(CONTENT_DATABASE_SCHEMA_VERSION);
    const metadata = readMetadata();
    expect([...metadata.keys()].sort()).toEqual([...CONTENT_METADATA_NAMES].sort());
    expect(metadata.get('schema_version')).toBe(String(CONTENT_DATABASE_SCHEMA_VERSION));
    expect(metadata.get('database_kind')).toBe('public');
    expect(metadata.get('divinum_officium_repository')).toBe(config.repositoryUrl);
    expect(metadata.get('divinum_officium_commit')).toBe(config.commit);
    expect(metadata.get('languages')).toBe('["la"]');
    expect(metadata.get('text_count')).toBe(String(EXPECTED_LATIN_TEXT_COUNT));
  });

  test('empreinte recalculée égale à l’empreinte enregistrée', () => {
    expect(computeContentFingerprint(database)).toBe(readMetadata().get('content_fingerprint'));
  });

  test('aucun texte aux droits non clarifiés, aucun texte hors du latin', () => {
    const placeholders = PUBLISHABLE_RIGHTS_STATUSES.map(() => '?').join(',');
    const sql = `SELECT count(*) n FROM texts t JOIN sources s ON s.id=t.source_id
      WHERE s.rights_status NOT IN (${placeholders})`;
    expect(countRows(sql, ...PUBLISHABLE_RIGHTS_STATUSES)).toBe(0);
    expect(countRows("SELECT count(*) n FROM texts WHERE language<>'la'")).toBe(0);
  });

  test('chiffres attendus : textes latins, textes dépendant du jour, calendrier', () => {
    expect(countRows("SELECT count(*) n FROM texts WHERE language='la'")).toBe(EXPECTED_LATIN_TEXT_COUNT);
    expect(countRows("SELECT count(*) n FROM texts WHERE language='la' AND is_day_dependent=1")).toBe(
      EXPECTED_DAY_DEPENDENT_LATIN_TEXT_COUNT,
    );
    expect(countRows('SELECT count(DISTINCT month_day) n FROM calendar_entries')).toBe(
      EXPECTED_CALENDAR_DAY_COUNT,
    );
    expect(countRows('SELECT count(*) n FROM calendar_entries')).toBe(EXPECTED_CALENDAR_ENTRY_COUNT);
  });

  test('remplacements du temporal : 25, de la fiche du calendrier, fichiers lus présents dans les deux domaines', () => {
    expect(countRows('SELECT count(*) n FROM temporal_substitutions')).toBe(
      EXPECTED_TEMPORAL_SUBSTITUTION_COUNT,
    );
    expect(
      countRows(
        'SELECT count(*) n FROM temporal_substitutions WHERE source_id <> ?',
        config.calendarSourceId,
      ),
    ).toBe(0);
    const missingTargets = database
      .prepare(
        `SELECT t.to_file AS file, d.domain AS domain
         FROM temporal_substitutions t CROSS JOIN (SELECT 'missa' AS domain UNION ALL SELECT 'horas') d
         WHERE NOT EXISTS (SELECT 1 FROM texts x WHERE x.domain = d.domain AND x.file = t.to_file
           AND x.language = 'la')`,
      )
      .all();
    expect(missingTargets).toEqual([]);
  });

  test('aucune ligne visée par une règle d’exclusion de divinum-officium.json', () => {
    const excluded = readTexts().filter((text) => matchExclusionRule(config.exclusions, text) !== null);
    expect(excluded.map(describeTextKey)).toEqual([]);
  });

  test('contrôle de langue : aucun texte signalé hors des exceptions', () => {
    const { exceptions, problems } = readLanguageCheckExceptions(
      DEFAULT_CONTENT_PATHS.languageCheckExceptions,
      'language-check-exceptions.json',
    );
    expect(problems).toEqual([]);
    const allowed = new Set(exceptions.map(describeTextKey));
    const flagged = readTexts()
      .filter((text) => checkTextLanguage(text.content).suspectedLanguage !== null)
      .map(describeTextKey)
      .filter((key) => !allowed.has(key));
    expect(flagged).toEqual([]);
  });

  test('contrôle de langue des titres du calendrier : seuls les titres notés dans calendarTitles', () => {
    const { calendarTitleExceptions } = readLanguageCheckExceptions(
      DEFAULT_CONTENT_PATHS.languageCheckExceptions,
      'language-check-exceptions.json',
    );
    const flagged = database
      .prepare('SELECT month_day, position, file, title FROM calendar_entries')
      .all()
      .filter((row) => checkTextLanguage(String(row.title)).suspectedLanguage !== null)
      .map((row) =>
        describeCalendarEntryKey({
          monthDay: String(row.month_day),
          position: Number(row.position),
          file: String(row.file),
        }),
      );
    expect(flagged.sort()).toEqual(calendarTitleExceptions.map(describeCalendarEntryKey).sort());
  });

  test('renvois gardés : dans les textes dépendant du jour, cible dans la base sauf deux cas comptés', () => {
    const inclusions = listKeptInclusions();
    expect(inclusions.filter((inclusion) => !inclusion.text.isDayDependent).map(describeInclusion)).toEqual(
      [],
    );
    const displayResolved = inclusions.filter(isResolvedByGetrefs);
    const unresolved = inclusions.filter(({ text, file, section }) => !isStored(text.domain, file, section));
    const outside = unresolved.filter(({ text, file }) => !isStored(text.domain, file));
    // Fichier dans la base, section absente, et pas un cas de getrefs : renvoi cassé.
    const broken = unresolved.filter(
      (inclusion) => !displayResolved.includes(inclusion) && !outside.includes(inclusion),
    );
    expect(broken.map(describeInclusion)).toEqual([]);
    expect(displayResolved).toHaveLength(EXPECTED_DISPLAY_RESOLVED_INCLUSIONS);
    expect(outside.filter(({ file }) => !file.startsWith('SanctiM/')).map(describeInclusion)).toEqual([]);
    expect(outside).toHaveLength(EXPECTED_KEPT_INCLUSIONS_OUTSIDE_DATABASE);
  });

  test('renvois gardés hors de la base : ôtés en 1960 par les conditions, chaque jour de la semaine', () => {
    const outsideTexts = new Set(
      listKeptInclusions()
        .filter(({ text, file }) => !isStored(text.domain, file))
        .map(({ text }) => text),
    );
    const survivors = [...outsideTexts].flatMap((text) =>
      WEEKDAY_VALUES.flatMap((feria) => {
        const processed = processConditionalLines(text.content.split('\n'), { subjects: { feria } });
        // Une condition qui ne dépend pas que du jour de la semaine : contrôle impossible, à regarder.
        if (processed.isDayDependent) return [`${describeTextKey(text)} : condition autre que « feria »`];
        return processed.lines.flatMap((line) => {
          const inclusion = parseKeptInclusion(text, line);
          return inclusion && !isStored(text.domain, inclusion.file)
            ? [`feria ${feria}, ${describeInclusion(inclusion)}`]
            : [];
        });
      }),
    );
    expect(survivors).toEqual([]);
  });

  test('renvois de domaine : liste calculée, figée (renvois écrits et héritages)', () => {
    const texts = listKeptInclusions()
      .filter((inclusion) => isDomainReference(inclusion))
      .map(({ text }) => `${text.domain}/${text.file} [${text.section}]`);
    expect([...new Set(texts)].sort()).toEqual(
      [...EXPECTED_DOMAIN_REFERENCE_TEXTS, ...listExpectedInheritedTexts()].sort(),
    );
  });

  test('héritages de domaine : texte « @Parent:Section » seul, autre texte pour la messe', () => {
    const malformed = Object.entries(EXPECTED_INHERITED_DOMAIN_REFERENCES).flatMap(([file, sections]) =>
      sections.filter((section) => !/^@[^\n:]+:([^\n:]+)$/.test(readLatinText('horas', file, section))),
    );
    expect(malformed).toEqual([]);
    expect(listExpectedInheritedTexts()).toHaveLength(138);
    // Comme C10b : même oraison, accents différents (« cœlis » pour la messe, « cælis » pour l'office).
    expect(readLatinText('horas', 'Sancti/Bavaria/Monacensis/09-02', 'Oratio')).toBe('@Sancti/09-02:Oratio');
    expect(readLatinText('missa', 'Sancti/09-02', 'Oratio')).toMatch(/gloriósum in cœlis\./);
    expect(readLatinText('horas', 'Sancti/09-02', 'Oratio')).toMatch(/gloriósum in cælis\./);
    expect(readLatinText('horas', 'Sancti/Urbis/05-03', 'Oratio')).toBe('@Sancti/05-03:Oratio');
    expect(readLatinText('missa', 'Sancti/05-03', 'Oratio')).toMatch(/Inventióne passiónis/);
    expect(readLatinText('horas', 'Sancti/05-03', 'Oratio')).toMatch(/Inventióne, passiónis/);
    // Chaîne : parent emprunté à l'office, lui-même gardé.
    expect(readLatinText('horas', 'Sancti/Urbis/06-28t', 'Rule')).toBe('@Sancti/Urbis/07-03:Rule');
    expect(readLatinText('horas', 'Sancti/Urbis/07-03', 'Rule')).toBe('@Sancti/07-03:Rule');
  });

  test('renvoi de domaine de C10b [Oratio] : oraison de la messe et de l’office, accents différents', () => {
    expect(readLatinText('horas', 'Commune/C10b', 'Oratio')).toBe('@Sancti/01-01:Oratio');
    expect(readLatinText('missa', 'Sancti/01-01', 'Oratio')).toMatch(/humáno generi præmia/);
    expect(readLatinText('horas', 'Sancti/01-01', 'Oratio')).toMatch(/humáno géneri prǽmia/);
  });

  test('parenthèse échappée de Quad6-6 [Prelude] : les conditions du moteur la rendent telle que DO', () => {
    const content = readLatinText('missa', 'Tempora/Quad6-6', 'Prelude');
    const escaped = content.split('\n').filter((line) => line.startsWith('~('));
    expect(escaped).toEqual([
      '~(Tunc, detecto Calice, dicit:)~',
      '~(Deinde disjunctis manibus dicit:)',
      '~(Extensis manibus prosequitur:)',
    ]);
    // Section sans condition propre : la passe du moteur ne retire aucune ligne, quel que soit le jour.
    const contexts: Record<string, string>[] = [
      {},
      { tempore: 'Passionis', feria: '7', die: 'Sabbato Sancto' },
    ];
    for (const subjects of contexts) {
      const processed = processConditionalLines(content.split('\n'), { subjects });
      expect(processed.isDayDependent).toBe(false);
      expect(processed.lines).toEqual(content.split('\n').map((line) => line.replace(/^~/, '')));
    }
  });

  test('gabarits des heures : six fichiers, une seule fois, égaux au fichier octet pour octet', () => {
    const rows = database
      .prepare(
        `SELECT domain, file, section, variant_condition, language, position, is_day_dependent, content
         FROM texts WHERE file LIKE 'Ordinarium/%' ORDER BY file`,
      )
      .all();
    expect(rows.map((row) => row.file)).toEqual(
      Object.keys(EXPECTED_HOUR_TEMPLATE_FINGERPRINTS).map((hour) => `Ordinarium/${hour}`),
    );
    for (const { file, content, ...columns } of rows) {
      expect(columns, String(file)).toEqual({
        domain: 'horas',
        section: '__preamble',
        variant_condition: '',
        language: 'la',
        position: 0,
        is_day_dependent: 1,
      });
      const fingerprint = createHash('sha256')
        .update(`${String(content)}\n`)
        .digest('hex');
      expect(fingerprint, String(file)).toBe(
        EXPECTED_HOUR_TEMPLATE_FINGERPRINTS[String(file).slice('Ordinarium/'.length)],
      );
    }
  });

  test('calendrier 1960 : 7 octobre, Notre-Dame du Rosaire', () => {
    const day = readRow("SELECT * FROM calendar_entries WHERE month_day='10-07' AND position=0");
    expect(day?.file).toBe('Sancti/10-07');
    expect(day?.title).toBe('Festum Beatae Mariae Virginis a Rosario');
    expect(day?.source_id).toBe(config.calendarSourceId);
  });

  test('messe du 7 octobre : introït et évangile par renvoi', () => {
    expect(readLatinText('missa', 'Sancti/10-07', 'Introitus')).toMatch(/Gaudeámus omnes in Dómino/);
    expect(readLatinText('missa', 'Sancti/10-07', 'Evangelium')).not.toMatch(/@|⟦/);
  });

  test('fêtes du calendrier : pas de renvoi cassé', () => {
    const sql = `SELECT count(*) n FROM texts t JOIN calendar_entries c ON c.file=t.file
      WHERE t.content LIKE '%⟦manquant%'`;
    expect(countRows(sql)).toBe(0);
  });
});
