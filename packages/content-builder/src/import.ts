// npm run contenu:construire               → content/build/public.sqlite : publiable
// npm run contenu:construire -- --prive    → content/private/prive.sqlite : avec le français, à ne pas diffuser
// Lit Divinum Officium dans .cache/divinum-officium (npm run contenu:sources) et les fiches de content/sources.
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync, rmSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { CONTENT_DATABASE_SCHEMA_SQL, isPublishableRightsStatus } from '@vigilia/content-schema';
import {
  describeCacheProblem,
  inspectDivinumOfficiumCache,
  readDivinumOfficiumConfig,
} from './divinum-officium.ts';
import { DEFAULT_CONTENT_PATHS, DIVINUM_OFFICIUM_CONFIG_PATH, REPOSITORY_ROOT } from './paths.ts';
import { loadTextSources } from './text-sources.ts';
import { Corpus } from './textes.ts';

function arreter(message: string): never {
  console.error(message);
  process.exit(1);
}

function lireOuArreter<T>(lire: () => T): T {
  try {
    return lire();
  } catch (erreur) {
    arreter(erreur instanceof Error ? erreur.message : String(erreur));
  }
}

const args = process.argv.slice(2);
const prive = args.includes('--prive');
const inconnus = args.filter((a) => a !== '--prive');
if (inconnus.length)
  arreter(`Argument inconnu : ${inconnus.join(' ')}\nUsage : npm run contenu:construire [-- --prive]`);

const depot = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
const config = lireOuArreter(() => readDivinumOfficiumConfig(DIVINUM_OFFICIUM_CONFIG_PATH));
// La base publique n'exige que les dossiers publics ; la base privée exige aussi le français.
const usage = prive ? 'private' : 'public';
const probleme = describeCacheProblem(
  inspectDivinumOfficiumCache(config, depot, usage),
  config,
  depot,
  usage,
);
if (probleme) arreter(probleme);

// Dossier de Divinum Officium, code de langue, fiche de la source.
const CORPUS: [dossier: string, langue: string, source: string][] = [
  ['Latin', 'la', 'do-latin'],
  ['Francais', 'fr', 'do-francais'],
];
const sources = lireOuArreter(() => loadTextSources(DEFAULT_CONTENT_PATHS.sourcesDirectory));
const sansFiche = CORPUS.map(([, , id]) => id).filter((id) => !sources.some((s) => s.id === id));
if (sansFiche.length) arreter(`Fiche absente dans content/sources : ${sansFiche.join(', ')}.`);
// Liste blanche : seuls les statuts publiables entrent dans la base publique.
const retenues = sources.filter((s) => prive || isPublishableRightsStatus(s.statut));

const www = join(depot, 'web/www');
// La base privée va dans content/private/, jamais dans content/build/.
const cible = prive ? DEFAULT_CONTENT_PATHS.privateDatabase : DEFAULT_CONTENT_PATHS.publicDatabase;
mkdirSync(dirname(cible), { recursive: true });
rmSync(cible, { force: true });

const db = new DatabaseSync(cible);
// L'index FTS5 est créé par l'app au premier lancement : Node 22 n'embarque pas FTS5.
db.exec(CONTENT_DATABASE_SCHEMA_SQL);
db.exec('PRAGMA foreign_keys=ON;');

const insSource = db.prepare('INSERT INTO sources VALUES(?,?,?,?)');
for (const s of retenues) insSource.run(s.id, s.nom, s.statut, s.note);

const DOSSIERS: Record<string, string[]> = {
  missa: ['Commune', 'Sancti', 'Tempora', 'Ordo'],
  horas: ['Commune', 'Sancti', 'Tempora', 'Psalterium', 'Martyrologium', 'Appendix'],
};
const ins =
  db.prepare(`INSERT INTO textes(domaine,fichier,section,condition,ordre,langue,dynamique,contenu,source_id)
  VALUES(?,?,?,?,?,?,?,?,?)`);
const bilan: Record<string, unknown> = {};

db.exec('BEGIN');
for (const [dossier, langue, source] of CORPUS) {
  if (!retenues.some((s) => s.id === source)) continue;
  const c = new Corpus(www, dossier);
  let textes = 0,
    dependantsDuJour = 0;
  for (const [dom, dirs] of Object.entries(DOSSIERS))
    for (const d of dirs) {
      const racine = join(www, dom, dossier),
        base = join(racine, d);
      if (!existsSync(base)) continue;
      for (const f of readdirSync(base, { recursive: true, encoding: 'utf8' }).sort()) {
        if (!f.endsWith('.txt')) continue;
        const fichier = relative(racine, join(base, f))
          .replace(/\\/g, '/')
          .replace(/\.txt$/, '');
        const secs = c.sections(dom, fichier);
        const brut = c.lire(dom, fichier)?.find((s) => s.nom === '__preamble');
        // Psaumes, martyrologe… : fichiers sans sections.
        const liste = secs.length ? secs : brut ? [{ ...brut, nom: 'texte' }] : [];
        liste.forEach((s, i) => {
          const r = c.resoudre(dom, fichier, s);
          if (!r.texte.trim()) return;
          ins.run(dom, fichier, s.nom, s.condition, i, langue, r.dynamique ? 1 : 0, r.texte, source);
          textes++;
          if (r.dynamique) dependantsDuJour++;
        });
      }
    }
  bilan[langue] = {
    textes,
    dependantsDuJour,
    renvoisManquants: c.manquants.size,
    substitutionsRefusees: [...c.substitutionsRefusees],
    exemples: [...c.manquants].slice(0, 25),
  };
}

// Calendrier : chaque édition ne note que ses changements par rapport à la précédente.
const kal = new Map<string, { fichier: string; titre: string; rang: string }[]>();
for (const a of ['1570', '1888', '1906', '1939', '1954', '1955', '1960'])
  for (const l of readFileSync(join(www, 'Tabulae/Kalendaria', `${a}.txt`), 'utf8').split(/\r?\n/)) {
    const p = l.split('=');
    const jour = p[0] ?? ''; // « split » rend toujours au moins un élément.
    if (!/^\d\d-\d\d$/.test(jour) || !p[1]) continue;
    if (p[1].startsWith('XXXXX')) {
      kal.delete(jour);
      continue;
    }
    kal.set(
      jour,
      p[1].split('~').map((f, i) => ({
        fichier: `Sancti/${f.trim()}`,
        titre: p[2 + 2 * i] ?? '',
        rang: p[3 + 2 * i] ?? '',
      })),
    );
  }
const insJour = db.prepare('INSERT INTO calendrier VALUES(?,?,?,?,?)');
for (const [j, es] of [...kal].sort()) es.forEach((e, i) => insJour.run(j, i, e.fichier, e.titre, e.rang));
db.exec('COMMIT; VACUUM;');
bilan.joursAuCalendrier = kal.size;
bilan.base = relative(REPOSITORY_ROOT, cible).replace(/\\/g, '/');
console.log(JSON.stringify(bilan, null, 1));
db.close();
