/**
 * Empreintes de l'oracle (ADR 0008, section 8.9), sans texte.
 *
 * - Par sortie (sorte, année) : sha256 du fichier, noté au manifeste (`oracle-manifest.ts`).
 * - Par unité (date, sorte, messe) : sha256 des lignes de l'unité, 16 premiers caractères
 *   hexadécimaux, dans `oracle-line-fingerprints.json`. Les sections des propres d'une messe forment
 *   une seule unité. L'ordinaire d'une messe est sa ligne, qui cite ses textes par leur empreinte, et la
 *   ligne des prières, commune à toutes. `--compare-fingerprints <fichier>` liste les jours où deux
 *   fichiers d'empreintes diffèrent (par exemple Windows face à Linux).
 */
import { createHash, type Hash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import { describeRepositoryPath } from '../paths.ts';
import { describeOracleUnit, ORACLE_OUTPUT_KINDS, type OracleOutputKind } from './oracle-line.ts';
import { isOrdinaryDefinition, isOrdinaryPrayers } from './ordinary-output.ts';

/** Version du format de `oracle-line-fingerprints.json`. */
export const LINE_FINGERPRINTS_SCHEMA_VERSION = 1;

/** Longueur gardée d'une empreinte d'unité (caractères hexadécimaux). */
const UNIT_FINGERPRINT_LENGTH = 16;

const sha256Schema = z.string().regex(/^sha256:[0-9a-f]{64}$/);

const outputFingerprintsSchema = z.strictObject({
  kind: z.enum(ORACLE_OUTPUT_KINDS),
  /** Empreinte du fichier d'où viennent les empreintes d'unités. */
  sha256: sha256Schema,
  /** Unité (`describeOracleUnit`) → empreinte. */
  units: z.record(z.string(), z.string().regex(/^[0-9a-f]{16}$/)),
});

/** Contenu de `oracle-line-fingerprints.json`. */
export const lineFingerprintsFileSchema = z.strictObject({
  schema: z.literal(LINE_FINGERPRINTS_SCHEMA_VERSION),
  platform: z.string().min(1),
  divinumOfficiumCommit: z.string().min(1),
  /** Nom de la sortie (`horas-2026.jsonl`…) → ses empreintes. */
  outputs: z.record(z.string(), outputFingerprintsSchema),
});

/** Empreintes d'une sortie. */
export type OutputFingerprints = z.infer<typeof outputFingerprintsSchema>;
/** Contenu de `oracle-line-fingerprints.json`. */
export type LineFingerprintsFile = z.infer<typeof lineFingerprintsFileSchema>;

/**
 * Empreinte sha256 d'un contenu, sous la forme « sha256:<hex> » du manifeste.
 * @param content Octets ou texte (UTF-8).
 */
export function computeSha256Label(content: Buffer | string): string {
  return `sha256:${createHash('sha256').update(content).digest('hex')}`;
}

/**
 * Empreinte sha256 d'un fichier, sous la forme « sha256:<hex> ».
 * @param path Chemin du fichier.
 */
export function computeFileSha256Label(path: string): string {
  return computeSha256Label(readFileSync(path));
}

/** Date et numéro de messe d'une ligne, sans valider le reste (le lanceur l'a validée). */
function readUnitIdentity(line: string): { date: string; massNumber: number | null } {
  const value: unknown = JSON.parse(line);
  if (typeof value !== 'object' || value === null) throw new Error('Ligne de l’oracle : objet attendu.');
  const { date, massNumber } = value as { date?: unknown; massNumber?: unknown };
  if (typeof date !== 'string' || (massNumber !== null && typeof massNumber !== 'number')) {
    throw new Error('Ligne de l’oracle : « date » ou « massNumber » invalide.');
  }
  return { date, massNumber };
}

/**
 * Empreintes des unités d'une sortie annuelle : sha256 des lignes de chaque unité, dans l'ordre du
 * fichier, chacune suivie de « \n ». Ordinaire : les définitions ne comptent pas, et la ligne des
 * prières précède la ligne de chaque messe.
 * @param text Contenu de la sortie (JSONL).
 * @param kind Sorte de la sortie.
 * @returns Unité → 16 premiers caractères hexadécimaux, unités triées.
 */
export function computeUnitFingerprints(text: string, kind: OracleOutputKind): Record<string, string> {
  const hashes = new Map<string, Hash>();
  let shared = '';
  for (const line of text.split('\n')) {
    if (line === '' || (kind === 'ordinary' && isOrdinaryDefinition(line))) continue;
    if (kind === 'ordinary' && isOrdinaryPrayers(line)) {
      shared = `${line}\n`;
      continue;
    }
    const unit = describeOracleUnit(readUnitIdentity(line), kind);
    const hash = hashes.get(unit) ?? createHash('sha256').update(shared);
    hashes.set(unit, hash.update(`${line}\n`));
  }
  const entries = [...hashes].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return Object.fromEntries(
    entries.map(([unit, hash]) => [unit, hash.digest('hex').slice(0, UNIT_FINGERPRINT_LENGTH)]),
  );
}

/** Une sortie annuelle à prendre en compte : nom, sorte, chemin, empreinte du fichier. */
export type FingerprintedOutput = { fileName: string; kind: OracleOutputKind; path: string; sha256: string };

/**
 * Empreintes par unité de plusieurs sorties. Une sortie déjà présente dans `previous` avec la même
 * empreinte de fichier n'est pas relue.
 * @param input Plateforme, commit, sorties, fichier précédent (ou `null`).
 */
export function buildLineFingerprints(input: {
  platform: string;
  divinumOfficiumCommit: string;
  outputs: readonly FingerprintedOutput[];
  previous: LineFingerprintsFile | null;
}): LineFingerprintsFile {
  const outputs: Record<string, OutputFingerprints> = {};
  for (const output of [...input.outputs].sort((left, right) => (left.fileName < right.fileName ? -1 : 1))) {
    const known = input.previous?.outputs[output.fileName];
    outputs[output.fileName] =
      known !== undefined && known.sha256 === output.sha256 && known.kind === output.kind
        ? known
        : {
            kind: output.kind,
            sha256: output.sha256,
            units: computeUnitFingerprints(readFileSync(output.path, 'utf8'), output.kind),
          };
  }
  return {
    schema: LINE_FINGERPRINTS_SCHEMA_VERSION,
    platform: input.platform,
    divinumOfficiumCommit: input.divinumOfficiumCommit,
    outputs,
  };
}

/**
 * Lit un fichier d'empreintes par unité.
 * @param path Chemin du fichier.
 * @returns Son contenu, ou `null` s'il n'existe pas.
 * @throws Error en français s'il est illisible ou invalide.
 */
export function readLineFingerprints(path: string): LineFingerprintsFile | null {
  if (!existsSync(path)) return null;
  const label = describeRepositoryPath(path);
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error(`${label} : JSON illisible.`);
  }
  const result = validateWithSchema(lineFingerprintsFileSchema, value);
  if (!result.success) throw new Error(`${label} invalide :\n- ${result.problems.join('\n- ')}`);
  return result.data;
}

/**
 * Écrit un fichier d'empreintes par unité (une unité par ligne, pour un diff lisible).
 * @param path Chemin du fichier.
 * @param file Contenu.
 */
export function writeLineFingerprints(path: string, file: LineFingerprintsFile): void {
  writeFileSync(path, `${JSON.stringify(file, null, 1)}\n`);
}

/** Résultat d'une comparaison de deux fichiers d'empreintes par unité. */
export type LineFingerprintsComparison = {
  /** Sorties présentes des deux côtés, comparées unité par unité. */
  comparedOutputs: string[];
  /** Sorties d'un seul côté : non comparées. */
  onlyInReference: string[];
  onlyInCandidate: string[];
  /** Jours qui diffèrent (date → unités, triées), dates triées. */
  differingDays: Array<{ date: string; units: string[] }>;
};

/** Unités qui diffèrent entre deux empreintes d'une même sortie (absentes d'un côté comprises). */
function listDifferingUnits(
  reference: OutputFingerprints | undefined,
  candidate: OutputFingerprints | undefined,
): string[] {
  const referenceUnits = reference?.units ?? {};
  const candidateUnits = candidate?.units ?? {};
  const units = new Set([...Object.keys(referenceUnits), ...Object.keys(candidateUnits)]);
  return [...units].filter((unit) => referenceUnits[unit] !== candidateUnits[unit]);
}

/**
 * Compare deux fichiers d'empreintes par unité, sur les sorties présentes des deux côtés.
 * @param reference Fichier de référence (par exemple celui de la CI).
 * @param candidate Fichier comparé (par exemple celui de cette machine).
 */
export function compareLineFingerprints(
  reference: LineFingerprintsFile,
  candidate: LineFingerprintsFile,
): LineFingerprintsComparison {
  const referenceNames = Object.keys(reference.outputs).sort();
  const candidateNames = Object.keys(candidate.outputs).sort();
  const comparedOutputs = referenceNames.filter((name) => name in candidate.outputs);
  const byDate = new Map<string, string[]>();
  for (const name of comparedOutputs) {
    for (const unit of listDifferingUnits(reference.outputs[name], candidate.outputs[name])) {
      const date = unit.slice(0, unit.indexOf('|'));
      byDate.set(date, [...(byDate.get(date) ?? []), unit]);
    }
  }
  return {
    comparedOutputs,
    onlyInReference: referenceNames.filter((name) => !(name in candidate.outputs)),
    onlyInCandidate: candidateNames.filter((name) => !(name in reference.outputs)),
    differingDays: [...byDate.keys()]
      .sort()
      .map((date) => ({ date, units: (byDate.get(date) ?? []).sort() })),
  };
}
