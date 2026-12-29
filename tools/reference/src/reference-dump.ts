/**
 * Lecture de la sortie de `perl/dump-sections.pl` (ADR 0007, section 6.3).
 *
 * Sortie standard : une ligne par section, `domaine TAB fichier TAB section TAB texte`, sauts de ligne
 * du texte remplacés par U+001F. Le texte peut contenir des tabulations : on coupe aux **trois
 * premières** seulement.
 * Erreur standard : `diagnostic TAB nom TAB valeur…`. Toute autre ligne est un message de Perl.
 * `readDumpSectionsRun` refuse une sortie sans section, ou des diagnostics de problème différents de
 * leur valeur attendue : « contenu:comparer » rend alors le code 2 (comparaison impossible).
 */
import type { LanguageIndependentFolder } from '@vigilia/content-builder';
import { TEXT_DOMAINS, type TextDomain } from '@vigilia/content-schema';
import type { DumpSectionsRun } from './perl-runtime.ts';

/** Séparateur des lignes du texte dans la sortie de Perl (U+001F, « unit separator »). */
export const UNIT_SEPARATOR = String.fromCharCode(0x1f);

/** Une section rendue par le moteur de Divinum Officium. */
export type ReferenceSection = {
  domain: TextDomain;
  /**
   * Chemin relatif au dossier de langue, sans « .txt », avec « / » (ex. `Sancti/10-07`) ; pour un
   * dossier hors langue, relatif au dossier du domaine (`Ordinarium/Laudes`).
   */
  file: string;
  section: string;
  /** Texte rendu, sauts de ligne rétablis. */
  text: string;
};

const TAB = '\t';
const LINE_SEPARATOR_PATTERN = new RegExp(UNIT_SEPARATOR, 'g');

/** Longueur de l'extrait d'une ligne fautive cité dans une erreur. */
const MAX_EXCERPT_LENGTH = 80;

function isTextDomain(value: string): value is TextDomain {
  return (TEXT_DOMAINS as readonly string[]).includes(value);
}

/**
 * Lit une ligne de la sortie de Perl.
 * @param line Ligne sans son saut de ligne final.
 * @throws Error en français si la ligne n'a pas trois tabulations ou si le domaine est inconnu.
 */
export function parseReferenceLine(line: string): ReferenceSection {
  const firstTab = line.indexOf(TAB);
  const secondTab = firstTab < 0 ? -1 : line.indexOf(TAB, firstTab + 1);
  const thirdTab = secondTab < 0 ? -1 : line.indexOf(TAB, secondTab + 1);
  if (thirdTab < 0)
    throw new Error(
      `Ligne de Perl mal formée (moins de trois tabulations) : ${line.slice(0, MAX_EXCERPT_LENGTH)}`,
    );
  const domain = line.slice(0, firstTab);
  if (!isTextDomain(domain)) throw new Error(`Ligne de Perl : domaine inconnu « ${domain} ».`);
  const file = line.slice(firstTab + 1, secondTab);
  const section = line.slice(secondTab + 1, thirdTab);
  if (file === '' || section === '')
    throw new Error(`Ligne de Perl sans fichier ou sans section : ${line.slice(0, MAX_EXCERPT_LENGTH)}`);
  return {
    domain,
    file,
    section,
    text: line.slice(thirdTab + 1).replace(LINE_SEPARATOR_PATTERN, '\n'),
  };
}

/**
 * Clé d'une section : domaine, fichier, section.
 * @param key Domaine, fichier et section.
 */
export function describeSectionKey(key: { domain: string; file: string; section: string }): string {
  return JSON.stringify([key.domain, key.file, key.section]);
}

/**
 * Lit toute la sortie standard de Perl.
 * @param output Sortie standard décodée en UTF-8.
 * @throws Error en français sur une ligne mal formée ou une clé rendue deux fois.
 */
export function parseReferenceDump(output: string): ReferenceSection[] {
  const sections: ReferenceSection[] = [];
  const seenKeys = new Set<string>();
  const lines = output.split('\n');
  if (lines.at(-1) === '') lines.pop();
  for (const line of lines) {
    const section = parseReferenceLine(line.endsWith('\r') ? line.slice(0, -1) : line);
    const key = describeSectionKey(section);
    if (seenKeys.has(key))
      throw new Error(
        `Section rendue deux fois par Perl : ${section.domain}/${section.file} [${section.section}]`,
      );
    seenKeys.add(key);
    sections.push(section);
  }
  return sections;
}

/** Ce que le script Perl dit de son travail, sur l'erreur standard. */
export type PerlDiagnostics = {
  perlVersion: string | null;
  fileCount: number | null;
  sectionCount: number | null;
  preambleCount: number | null;
  /** Avertissements de Perl, rendus muets par le script mais comptés. */
  warningCount: number | null;
  /** Textes qui contenaient déjà U+001F : ils seraient mal relus. Attendu : 0. */
  unitSeparatorCount: number | null;
  /** Longueur de `$error` du moteur (renvois trop imbriqués). Attendu : 0. */
  engineErrorLength: number | null;
  /** Fichiers sans en-tête dont le préambule rendu par setupstring diffère du fichier brut. */
  rawPreambleDifferences: { domain: string; file: string }[];
  /** Autres lignes de l'erreur standard, telles quelles. */
  otherMessages: string[];
};

const NUMERIC_DIAGNOSTICS = {
  'file-count': 'fileCount',
  'section-count': 'sectionCount',
  'preamble-count': 'preambleCount',
  'warning-count': 'warningCount',
  'unit-separator-count': 'unitSeparatorCount',
  'engine-error-length': 'engineErrorLength',
} as const;

/**
 * Lit l'erreur standard du script Perl.
 * @param stderr Erreur standard décodée en UTF-8.
 */
export function parsePerlDiagnostics(stderr: string): PerlDiagnostics {
  const diagnostics: PerlDiagnostics = {
    perlVersion: null,
    fileCount: null,
    sectionCount: null,
    preambleCount: null,
    warningCount: null,
    unitSeparatorCount: null,
    engineErrorLength: null,
    rawPreambleDifferences: [],
    otherMessages: [],
  };
  for (const rawLine of stderr.split('\n')) {
    const line = rawLine.replace(/\r$/, '');
    if (line.trim() === '') continue;
    const fields = line.split(TAB);
    if (fields[0] !== 'diagnostic' || fields.length < 3) {
      diagnostics.otherMessages.push(line);
      continue;
    }
    const name = fields[1] ?? '';
    if (name === 'perl-version') diagnostics.perlVersion = fields[2] ?? null;
    else if (name === 'raw-preamble-difference' && fields.length === 4) {
      diagnostics.rawPreambleDifferences.push({ domain: fields[2] ?? '', file: fields[3] ?? '' });
    } else if (name in NUMERIC_DIAGNOSTICS) {
      const value = Number(fields[2]);
      diagnostics[NUMERIC_DIAGNOSTICS[name as keyof typeof NUMERIC_DIAGNOSTICS]] = Number.isInteger(value)
        ? value
        : null;
    } else diagnostics.otherMessages.push(line);
  }
  return diagnostics;
}

/**
 * Diagnostics qui comptent un problème, et leur valeur attendue. Mesure du 4 décembre 2026 (Perl 5.38
 * de Git pour Windows, commit épinglé) : 0 pour chacun. Toute autre valeur, ou un diagnostic absent,
 * rend la comparaison impossible (code 2).
 */
export const EXPECTED_PERL_PROBLEM_COUNTS = [
  { name: 'warning-count', field: 'warningCount', expected: 0, meaning: 'avertissements de Perl' },
  {
    name: 'unit-separator-count',
    field: 'unitSeparatorCount',
    expected: 0,
    meaning: 'textes qui contenaient déjà U+001F, mal relus',
  },
  {
    name: 'engine-error-length',
    field: 'engineErrorLength',
    expected: 0,
    meaning: 'longueur de $error du moteur (renvois trop imbriqués)',
  },
] as const satisfies readonly {
  name: keyof typeof NUMERIC_DIAGNOSTICS;
  field: keyof PerlDiagnostics;
  expected: number;
  meaning: string;
}[];

/**
 * Ce qui rend la sortie de Perl inutilisable : aucune section, un nombre de sections annoncé autre
 * que celui lu, un diagnostic de problème absent ou différent de sa valeur attendue.
 * @param diagnostics Diagnostics lus sur l'erreur standard.
 * @param readSectionCount Nombre de sections lues sur la sortie standard.
 * @returns Un message par problème ; vide si la sortie convient.
 */
export function listReferenceDumpProblems(diagnostics: PerlDiagnostics, readSectionCount: number): string[] {
  const problems: string[] = [];
  if (readSectionCount === 0) problems.push('Perl n’a rendu aucune section.');
  if (diagnostics.sectionCount !== readSectionCount) {
    problems.push(
      `Perl annonce ${diagnostics.sectionCount ?? '?'} sections, ${readSectionCount} ont été lues.`,
    );
  }
  for (const { name, field, expected, meaning } of EXPECTED_PERL_PROBLEM_COUNTS) {
    const value = diagnostics[field];
    if (value === null)
      problems.push(`Diagnostic « ${name} » absent : le script Perl s’est arrêté avant la fin.`);
    else if (value !== expected) problems.push(`${name} vaut ${value}, attendu ${expected} (${meaning}).`);
  }
  return problems;
}

/** Messages de Perl repris dans l'erreur quand Perl échoue. */
const MAX_PERL_MESSAGES = 20;

/**
 * Lit et contrôle un passage de `dump-sections.pl` : code de sortie, sections, diagnostics.
 * @param run Code de sortie et sorties de Perl.
 * @returns Les diagnostics et les sections rendues.
 * @throws Error en français si Perl a échoué ou si sa sortie est inutilisable (`listReferenceDumpProblems`).
 */
export function readDumpSectionsRun(run: Pick<DumpSectionsRun, 'exitCode' | 'stdout' | 'stderr'>): {
  diagnostics: PerlDiagnostics;
  referenceSections: ReferenceSection[];
} {
  const diagnostics = parsePerlDiagnostics(run.stderr);
  if (run.exitCode !== 0) {
    throw new Error(
      `Perl a échoué (code ${run.exitCode}) :\n${diagnostics.otherMessages.slice(0, MAX_PERL_MESSAGES).join('\n')}`,
    );
  }
  const referenceSections = parseReferenceDump(run.stdout);
  const problems = listReferenceDumpProblems(diagnostics, referenceSections.length);
  if (problems.length > 0) throw new Error(`sortie de Perl inutilisable :\n- ${problems.join('\n- ')}`);
  return { diagnostics, referenceSections };
}

/**
 * Arguments du script Perl : un par dossier lu, dans l'ordre des domaines puis de la configuration ;
 * ensuite « raw:domaine:dossier » pour chaque dossier hors langue, rendu par `do_read` seul.
 * @param includedFolders `includedFolders` de divinum-officium.json.
 * @param languageIndependentFolders Dossiers hors langue du corpus comparé.
 */
export function listFolderArguments(
  includedFolders: Record<TextDomain, readonly string[]>,
  languageIndependentFolders: readonly LanguageIndependentFolder[],
): string[] {
  return [
    ...TEXT_DOMAINS.flatMap((domain) => includedFolders[domain].map((folder) => `${domain}:${folder}`)),
    ...languageIndependentFolders.map(({ domain, folder }) => `raw:${domain}:${folder}`),
  ];
}
