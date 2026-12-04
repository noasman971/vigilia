/**
 * Contrôle des licences des dépendances npm, lu dans package-lock.json.
 *
 * Spécification, sections 1 et 8 : éviter GPL et AGPL, licences contrôlées en CI.
 * Une licence copyleft (GPL, AGPL, LGPL) n'est admise que si l'expression SPDX offre
 * une autre option, comme « BSD-3-Clause OR GPL-2.0 » (node-forge).
 * Ce contrôle lit les licences déclarées, pas les fichiers LICENSE eux-mêmes.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describeError } from './errors.ts';

/** Identifiants SPDX refusés quand ils sont la seule option : GPL, AGPL, LGPL, toutes versions. */
const COPYLEFT_LICENSE_PATTERN = /^(?:A|L)?GPL(?:$|[-+])/i;

const LOCKFILE_LABEL = 'package-lock.json';

/** Résultat du contrôle : problèmes, et nombre de paquets lus (`null` sans lockfile). */
export type DependencyLicenseReport = { problems: string[]; checkedPackageCount: number | null };

type LicenseToken = '(' | ')' | 'AND' | 'OR' | 'WITH' | { identifier: string };

function tokenizeLicenseExpression(expression: string): LicenseToken[] {
  const words = expression.replace(/[()]/g, ' $& ').trim().split(/\s+/);
  return words.map((word) => {
    if (word === '(' || word === ')') return word;
    const keyword = word.toUpperCase();
    if (keyword === 'AND' || keyword === 'OR' || keyword === 'WITH') return keyword;
    return { identifier: word };
  });
}

/**
 * Lit une expression SPDX (« MIT », « (MIT OR GPL-2.0) », « A AND B ») et dit si une des options
 * évite toute licence copyleft. AND est prioritaire sur OR, comme dans SPDX.
 */
class LicenseExpressionReader {
  private position = 0;
  private readonly tokens: LicenseToken[];

  constructor(expression: string) {
    this.tokens = tokenizeLicenseExpression(expression);
  }

  /** @returns `true` ou `false`, ou `null` si l'expression n'est pas lisible. */
  readAcceptance(): boolean | null {
    const accepted = this.readAlternatives();
    return accepted !== null && this.position === this.tokens.length ? accepted : null;
  }

  private readAlternatives(): boolean | null {
    let accepted = this.readCombination();
    while (accepted !== null && this.tokens[this.position] === 'OR') {
      this.position++;
      const next = this.readCombination();
      accepted = next === null ? null : accepted || next;
    }
    return accepted;
  }

  private readCombination(): boolean | null {
    let accepted = this.readTerm();
    while (accepted !== null && this.tokens[this.position] === 'AND') {
      this.position++;
      const next = this.readTerm();
      accepted = next === null ? null : accepted && next;
    }
    return accepted;
  }

  private readTerm(): boolean | null {
    const token = this.tokens[this.position++];
    if (token === '(') {
      const accepted = this.readAlternatives();
      return this.tokens[this.position++] === ')' ? accepted : null;
    }
    if (token === undefined || typeof token === 'string') return null;
    // « GPL-2.0 WITH Classpath-exception-2.0 » reste une GPL : l'exception ne change pas le verdict.
    if (this.tokens[this.position] === 'WITH') {
      const exception = this.tokens[this.position + 1];
      if (exception === undefined || typeof exception === 'string') return null;
      this.position += 2;
    }
    return !COPYLEFT_LICENSE_PATTERN.test(token.identifier);
  }
}

/**
 * Dit si une licence déclarée sur npm est admise dans les dépendances de Vigilia.
 * @param expression Champ `license` d'un paquet, en SPDX.
 * @returns `true` si une option évite GPL, AGPL et LGPL ; `false` sinon ; `null` si illisible.
 */
export function isAcceptedLicenseExpression(expression: string): boolean | null {
  if (expression.trim() === '') return null;
  return new LicenseExpressionReader(expression).readAcceptance();
}

type LockfilePackage = { license?: unknown; version?: unknown; link?: unknown };

function describePackage(lockfileKey: string, entry: LockfilePackage): string {
  const name = lockfileKey.slice(lockfileKey.lastIndexOf('node_modules/') + 'node_modules/'.length);
  return typeof entry.version === 'string' ? `${name}@${entry.version}` : name;
}

function describeLicenseProblem(lockfileKey: string, entry: LockfilePackage): string | null {
  const name = describePackage(lockfileKey, entry);
  if (typeof entry.license !== 'string') {
    return `${LOCKFILE_LABEL} : ${name} ne déclare pas de licence. À vérifier à la main avant de le garder.`;
  }
  const accepted = isAcceptedLicenseExpression(entry.license);
  if (accepted === null) {
    return `${LOCKFILE_LABEL} : ${name}, licence illisible « ${entry.license} ». À vérifier à la main.`;
  }
  if (!accepted) {
    return `${LOCKFILE_LABEL} : ${name} est sous « ${entry.license} » (GPL, AGPL ou LGPL sans autre option). Demander au propriétaire.`;
  }
  return null;
}

/**
 * Contrôle la licence de chaque paquet installé d'après package-lock.json (format 2 ou 3).
 * Les liens vers les workspaces (`link: true`) et les workspaces eux-mêmes sont ignorés.
 * @param lockfilePath Chemin de package-lock.json.
 * @returns Les problèmes ; `checkedPackageCount` vaut `null` si le fichier n'existe pas.
 */
export function checkDependencyLicenses(lockfilePath: string): DependencyLicenseReport {
  if (!existsSync(lockfilePath)) return { problems: [], checkedPackageCount: null };
  let lockfile: unknown;
  try {
    lockfile = JSON.parse(readFileSync(lockfilePath, 'utf8'));
  } catch (error) {
    const reason = describeError(error);
    return { problems: [`${LOCKFILE_LABEL} : JSON illisible (${reason}).`], checkedPackageCount: 0 };
  }
  const packages: unknown =
    typeof lockfile === 'object' && lockfile !== null ? Reflect.get(lockfile, 'packages') : null;
  if (typeof packages !== 'object' || packages === null) {
    const problem = `${LOCKFILE_LABEL} : champ « packages » absent (lockfile 2 ou 3 attendu).`;
    return { problems: [problem], checkedPackageCount: 0 };
  }
  const installed = Object.entries(packages as Record<string, LockfilePackage>).filter(
    ([key, entry]) => key.includes('node_modules/') && entry.link !== true,
  );
  const problems = installed
    .map(([key, entry]) => describeLicenseProblem(key, entry))
    .filter((problem) => problem !== null);
  return { problems, checkedPackageCount: installed.length };
}
