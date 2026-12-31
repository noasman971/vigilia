/** Ligne de commande de l'outil : `npm run horaires -w @vigilia/parish-times -- tout`. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readEmber } from './ember.ts';
import { applyDecisions, collectDecisions, readDecisions, writeDecisions } from './decisions.ts';
import { exportTimes } from './export-times.ts';
import { readOpenStreetMap } from './openstreetmap.ts';
import { writeEdition, writeLibraryDocument, writePublishedFile, type PublishedFile } from './publication.ts';
import { visitAll } from './round.ts';
import { Store } from './store.ts';
import { openTool, PORT } from './tool-server.ts';

const HELP = `ouvrir     la page pour ajouter une paroisse et corriger un horaire
eglises    remplit la liste : les églises et leur site (Ember, puis OpenStreetMap)
tournee    visite les sites, cent cinquante à la fois, au plus une fois par jour chacun
exporter   écrit horaires.json, le fichier que l'app lit chaque jour
tout       les trois à la suite : à lancer chaque jour
app        met la liste dans la bibliothèque privée, pour l'app d'essai

HORAIRES_CONTACT   page ou courriel public donné à chaque site visité (obligatoire)
HORAIRES_DOSSIER   où garder la base et l'export (par défaut : .cache/horaires)
HORAIRES_MINUTES   temps le plus long d'une tournée (par défaut : sans limite)`;

const say = (line: string): void => void process.stdout.write(`${line}\n`);

const root = fileURLToPath(new URL('../../../', import.meta.url));
const folder = process.env['HORAIRES_DOSSIER'] ?? `${root}.cache/horaires`;
const decisionsPath = fileURLToPath(new URL('../decisions.json', import.meta.url));
const contact = process.env['HORAIRES_CONTACT'] ?? '';
const minutes = Number(process.env['HORAIRES_MINUTES'] ?? '');

async function fillPlaces(store: Store): Promise<void> {
  if (contact === '') throw new Error('Un contact public est obligatoire : HORAIRES_CONTACT.');
  const { churches, sites } = await readEmber(store, { contact, report: say });
  say(`${churches} églises reçues, ${sites} avec un site.`);
  try {
    await readOpenStreetMap(store, { contact, report: say });
  } catch (error) {
    // Un complément : sans lui, la tournée se fait quand même.
    say(error instanceof Error ? error.message : String(error));
  }
}

async function visitSites(store: Store): Promise<void> {
  const report = (line: string) => (line.startsWith('fini ') ? say(line) : undefined);
  const reports = [
    ...(await visitAll(store, { contact, report, ...(minutes > 0 ? { budget: minutes } : {}) })).values(),
  ];
  say(
    `${reports.length} sites visités, ${reports.filter(({ published }) => published > 0).length} avec un horaire lu.`,
  );
}

/** Églises du dernier export ; 0 : aucun. */
function countLast(path: string): number {
  if (!existsSync(path)) return 0;
  return Object.keys((JSON.parse(readFileSync(path, 'utf8')) as PublishedFile).e).length;
}

function writeExport(store: Store): void {
  const path = `${folder}/horaires.json`;
  const times = exportTimes(store);
  const count = times.churches.length;
  // Une panne de réseau, ou une base perdue, ne doit pas vider l'app : l'ancien fichier reste, et la commande échoue.
  if (count < countLast(path) / 2) throw new Error(`Seulement ${count} églises : l’ancien export est gardé.`);
  const sure = times.churches.filter(({ rules }) => rules.length > 0).length;
  writeFileSync(path, `${JSON.stringify(writePublishedFile(times))}\n`);
  say(`${sure} églises avec un horaire, ${times.churches.length - sure} à lire sur leur site.`);
}

/** Textes de la bibliothèque privée : jamais dans le dépôt public (docs/sources-et-droits.md). */
function writeLibrary(store: Store): void {
  const library = `${root}content/private/bibliotheque/eglises-paroisses`;
  const document = writeLibraryDocument(exportTimes(store));
  mkdirSync(library, { recursive: true });
  writeFileSync(`${library}/eglises.json`, JSON.stringify({ documents: { 'churches/paroisses': document } }));
  const sheet = `${root}content/sources/eglises-paroisses.json`;
  const edition = writeEdition(document);
  writeFileSync(
    sheet,
    readFileSync(sheet, 'utf8').replace(
      /^( {2}"edition": )".*"/mu,
      (_line, name: string) => `${name}${JSON.stringify(edition)}`,
    ),
  );
  say(`Écrit dans content/private/bibliotheque/eglises-paroisses/ : ${edition}`);
}

async function openPage(store: Store): Promise<void> {
  await openTool(store, {
    contact,
    onDecision: () => writeDecisions(decisionsPath, collectDecisions(store)),
  });
  say(`Ouvrez http://127.0.0.1:${PORT} (Ctrl+C pour arrêter)`);
  if (contact === '') say('Aucune visite possible sans HORAIRES_CONTACT, une page ou un courriel public.');
}

type Step = (store: Store) => void | Promise<void>;
const STEPS: ReadonlyMap<string, readonly Step[]> = new Map([
  ['ouvrir', [openPage]],
  ['eglises', [fillPlaces]],
  ['tournee', [visitSites]],
  ['exporter', [writeExport]],
  ['app', [writeLibrary]],
  ['tout', [fillPlaces, visitSites, writeExport]],
]);

const steps = STEPS.get(process.argv[2] ?? 'ouvrir');
if (steps === undefined) say(HELP);
else {
  mkdirSync(folder, { recursive: true });
  const store = new Store(`${folder}/collecte.sqlite`);
  try {
    for (const step of steps) {
      // Avant chaque étape : la première a pu faire connaître l'église d'une correction.
      applyDecisions(store, readDecisions(decisionsPath));
      await step(store);
    }
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
