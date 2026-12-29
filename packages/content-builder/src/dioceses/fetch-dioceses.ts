// Script « contenu:dioceses » : npm run contenu:dioceses
// Demande à OpenStreetMap les limites des diocèses (ODbL 1.0), les allège, et écrit les deux documents que lit l'app dans
// content/private/bibliotheque/ : dioceses-openstreetmap/ (limites) et eveques/ (bishops.json). Compare ensuite nos évêques à ceux
// de Wikidata (CC0), et dit les différences sans rien changer. Le relevé des limites est gardé dans .cache/dioceses/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DioceseBishops, DioceseDocumentName } from '@vigilia/content-schema';
import { createPoliteClient } from '../churches/polite-client.ts';
import { replaceEdition, writeDate } from '../churches/sheet-edition.ts';
import { exitWithError } from '../command-line.ts';
import { describeError } from '../errors.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath, REPOSITORY_ROOT } from '../paths.ts';
import { readBishopTable, writeBishops } from './bishop-table.ts';
import { FRENCH_DIOCESES } from './french-dioceses.ts';
import { LIMIT_CORRECTIONS } from './limit-corrections.ts';
import { downloadLimits } from './limits-download.ts';
import { outlineDioceses } from './outline.ts';
import { compareWithWikidata } from './wikidata-check.ts';

const CACHE = join(REPOSITORY_ROOT, '.cache', 'dioceses');
const TABLE = join(import.meta.dirname, 'bishops.json');
const LIMITS_SOURCE = 'dioceses-openstreetmap';
const BISHOPS_SOURCE = 'eveques';

const report = (line: string): void => console.log(line);

function writeSource(id: string, file: string, name: DioceseDocumentName, content: unknown): void {
  const directory = join(DEFAULT_CONTENT_PATHS.privateLibraryTexts, id);
  mkdirSync(directory, { recursive: true });
  const path = join(directory, `${file}.json`);
  const text = JSON.stringify({ documents: { [name]: content } });
  writeFileSync(path, text);
  report(`Écrit : ${describeRepositoryPath(path)} (${Math.round(text.length / 1000)} Ko).`);
}

function writeEdition(id: string, edition: string): void {
  const path = join(DEFAULT_CONTENT_PATHS.sourcesDirectory, `${id}.json`);
  writeFileSync(path, replaceEdition(readFileSync(path, 'utf8'), edition));
}

/** Ce que l'app dira, compté : évêques en place, sièges sans évêque, prénoms latins relus. */
function describeBishops({ date, dioceses }: DioceseBishops): string {
  const people = dioceses.flatMap(({ bishop }) => bishop ?? []);
  const reviewed = people.filter((bishop) => bishop.latin !== null).length;
  return (
    `${people.length} évêques pour ${dioceses.length} diocèses de France, contrôlés le ` +
    `${writeDate(Date.parse(date))} ; ${reviewed === 0 ? 'aucun prénom latin relu' : `prénoms latins relus : ${reviewed}`}.`
  );
}

async function fetchDioceses(): Promise<void> {
  const table = readBishopTable(JSON.parse(readFileSync(TABLE, 'utf8')), FRENCH_DIOCESES);
  const bishops = writeBishops(table, FRENCH_DIOCESES);
  writeSource(BISHOPS_SOURCE, 'eveques', 'dioceses/bishops', bishops);
  writeEdition(BISHOPS_SOURCE, describeBishops(bishops));
  report(describeBishops(bishops));

  const client = createPoliteClient({ report });
  const asked = FRENCH_DIOCESES.flatMap(({ limits }) => limits);
  const limits = outlineDioceses(
    FRENCH_DIOCESES,
    await downloadLimits({ directory: CACHE, client, report }, asked),
    LIMIT_CORRECTIONS,
  );
  writeSource(LIMITS_SOURCE, 'limites', 'dioceses/limits', limits);
  writeEdition(
    LIMITS_SOURCE,
    `Limites de ${limits.dioceses.length} diocèses de France, relevé du ${writeDate(Date.parse(limits.date))}, simplifiées à cent mètres près.`,
  );

  const differences = await compareWithWikidata(client, table, FRENCH_DIOCESES);
  report(
    differences.length === 0
      ? 'Wikidata nomme les mêmes évêques.'
      : `À contrôler, siège par siège (${describeRepositoryPath(TABLE)}) :\n- ${differences.join('\n- ')}`,
  );
}

fetchDioceses().catch((error: unknown) => exitWithError(describeError(error)));
