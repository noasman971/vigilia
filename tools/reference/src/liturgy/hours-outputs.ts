/**
 * Lecture des sorties des deux oracles pour la comparaison des heures.
 *
 * Avant toute lecture : manifeste présent, commit épinglé, script d'aujourd'hui, diagnostics à 0, et fichier
 * dont l'empreinte est encore celle du manifeste. Sinon la comparaison est impossible, et l'erreur donne la
 * commande à lancer. La version de Perl et la plateforme ne sont pas exigées : comparer ne demande pas Perl.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeRepositoryPath } from '../paths.ts';
import { describeRangeOptions, type MonthRange } from './hours-command.ts';
import { createHoursLineReader, type OracleHour } from './hours-line.ts';
import { findIntactOutput, isSamePass, readHoursManifest, type HoursManifest } from './hours-manifest.ts';
import { findHoursPass, type HoursPass } from './hours-pass.ts';
import { describeHoursFileName } from './hours-paths.ts';
import { listHoursOutputProblems } from './hours-run.ts';
import { computeFileSha256Label } from './oracle-fingerprints.ts';
import { parseOracleLine, type OfficeDayLine } from './oracle-line.ts';
import { readOracleManifest } from './oracle-manifest.ts';
import { ORACLE_MANIFEST_FILE_NAME, describeOracleOutputFileName } from './oracle-paths.ts';

/** Oracle des heures d'une plage : manifeste contrôlé, mois lus à la demande. */
export type HoursOracle = {
  readonly manifest: HoursManifest;
  /**
   * Heures d'un mois, dans l'ordre du fichier.
   * @throws Error en français : mois absent, modifié, ou de diagnostic non nul.
   */
  readMonth(month: string): OracleHour[];
};

/** Ce dont l'oracle doit venir : commit épinglé, et scripts d'aujourd'hui (nom affiché → empreinte). */
export type HoursOracleOrigin = {
  readonly pinnedCommit: string;
  readonly scripts: Readonly<Record<string, string>>;
  /** Passe attendue ; l'office du jour par défaut. */
  readonly pass?: HoursPass;
};

function describeRunHint(range: MonthRange, pass: HoursPass): string {
  return `Lance « npm run liturgie:oracle -- ${pass.flags} ${describeRangeOptions(range)} ».`;
}

/**
 * Ouvre l'oracle des heures.
 * @param directory Dossier des sorties.
 * @param origin Commit et scripts attendus.
 * @param range Plage demandée, pour la commande que cite une erreur.
 * @throws Error en français : manifeste absent, d'une autre passe, d'un autre commit, ou d'un script changé depuis.
 */
export function openHoursOracle(
  directory: string,
  { pinnedCommit, scripts, pass = findHoursPass(null) }: HoursOracleOrigin,
  range: MonthRange,
): HoursOracle {
  const label = describeRepositoryPath(directory);
  const hint = describeRunHint(range, pass);
  const { title } = pass;
  const manifest = readHoursManifest(directory, pass);
  if (manifest === null) throw new Error(`${title} absent, ou d'un ancien format (${label}). ${hint}`);
  if (!isSamePass(manifest.cacheKey, scripts)) {
    const names = Object.keys(manifest.cacheKey.scripts).join(', ');
    throw new Error(`${title} attendu ; ${label} contient une autre passe (${names}). ${hint}`);
  }
  const { divinumOfficiumCommit } = manifest.cacheKey;
  if (divinumOfficiumCommit !== pinnedCommit) {
    throw new Error(`${title} du commit ${divinumOfficiumCommit}, et non ${pinnedCommit}. ${hint}`);
  }
  const changed = Object.keys(scripts).filter((name) => manifest.cacheKey.scripts[name] !== scripts[name]);
  if (changed.length > 0) {
    throw new Error(`${title} périmé (${label}) : ${changed.join(', ')} a changé. ${hint}`);
  }
  return {
    manifest,
    readMonth(month) {
      const fileName = describeHoursFileName(month);
      const output = findIntactOutput(manifest.outputs, directory, fileName);
      if (output === null) throw new Error(`${fileName} absent de ${label}, ou modifié. ${hint}`);
      const problems = listHoursOutputProblems(fileName, output);
      if (problems.length > 0) throw new Error(`${title} à revoir :\n- ${problems.join('\n- ')}`);
      return readHours(join(directory, fileName));
    },
  };
}

function readHours(path: string): OracleHour[] {
  const reader = createHoursLineReader();
  return readFileSync(path, 'utf8')
    .split('\n')
    .flatMap((line) => (line === '' ? [] : (reader.readLine(line) ?? [])));
}

/**
 * Laudes d'une année selon l'oracle du calendrier (contrôle croisé).
 * @param directory Dossier de l'oracle du calendrier.
 * @param pinnedCommit Commit épinglé de Divinum Officium.
 * @param year Année.
 * @throws Error en français : sortie absente, modifiée ou d'un autre commit.
 */
export function readCalendarOffice(
  directory: string,
  pinnedCommit: string,
  year: number,
): Map<string, OfficeDayLine> {
  const fileName = describeOracleOutputFileName('horas', year);
  const path = join(directory, fileName);
  const manifest = readOracleManifest(directory, ORACLE_MANIFEST_FILE_NAME);
  const output = manifest?.outputs[fileName];
  if (
    manifest?.cacheKey.divinumOfficiumCommit !== pinnedCommit ||
    output === undefined ||
    !existsSync(path) ||
    computeFileSha256Label(path) !== output.sha256
  ) {
    throw new Error(
      `${fileName} absent de ${describeRepositoryPath(directory)}, modifié, ou d'un autre commit : ` +
        `le contrôle croisé le lit. Lance « npm run liturgie:oracle -- --from ${year} --to ${year} ».`,
    );
  }
  const lines = readFileSync(path, 'utf8').split('\n');
  const offices = lines.flatMap((line) =>
    line === '' ? [] : [parseOracleLine(line, 'horas') as OfficeDayLine],
  );
  return new Map(offices.map((office) => [office.date, office]));
}
