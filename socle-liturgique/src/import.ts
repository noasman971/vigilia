// npm run import -- <dépôt divinum-officium> [--prive]
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync, rmSync, existsSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Corpus } from './textes.ts';
import { SOURCES, PUBLIABLES } from './sources.ts';

const args = process.argv.slice(2);
const prive = args.includes('--prive');
const depot = args.find(a => !a.startsWith('--'));
if (!depot || !existsSync(join(depot, 'web/www/missa'))) {
  console.error('Usage : npm run import -- <dépôt divinum-officium> [--prive]');
  process.exit(1);
}
const www = join(depot, 'web/www');
const donnees = fileURLToPath(new URL('../donnees/', import.meta.url));
mkdirSync(donnees, { recursive: true });
const cible = join(donnees, prive ? 'prive.sqlite' : 'public.sqlite');
rmSync(cible, { force: true });

const db = new DatabaseSync(cible);
// L'index FTS5 est créé par l'app au premier lancement : Node 22 n'embarque pas FTS5.
db.exec(`
CREATE TABLE sources(id TEXT PRIMARY KEY, nom TEXT NOT NULL, statut TEXT NOT NULL, note TEXT NOT NULL);
CREATE TABLE textes(id INTEGER PRIMARY KEY, domaine TEXT NOT NULL, fichier TEXT NOT NULL, section TEXT NOT NULL,
  condition TEXT NOT NULL, ordre INTEGER NOT NULL, langue TEXT NOT NULL, dynamique INTEGER NOT NULL,
  contenu TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(id));
CREATE INDEX textes_cle ON textes(domaine, fichier, section, langue);
CREATE TABLE calendrier(jour TEXT NOT NULL, ordre INTEGER NOT NULL, fichier TEXT NOT NULL,
  titre TEXT NOT NULL, rang TEXT NOT NULL, PRIMARY KEY(jour, ordre));
PRAGMA foreign_keys=ON;`);

const publiables: readonly string[] = PUBLIABLES;
const retenues = SOURCES.filter(s => prive || publiables.includes(s.statut));
const insSource = db.prepare('INSERT INTO sources VALUES(?,?,?,?)');
for (const s of retenues) insSource.run(s.id, s.nom, s.statut, s.note);

const DOSSIERS: Record<string, string[]> = {
  missa: ['Commune', 'Sancti', 'Tempora', 'Ordo'],
  horas: ['Commune', 'Sancti', 'Tempora', 'Psalterium', 'Martyrologium', 'Appendix'],
};
const ins = db.prepare(`INSERT INTO textes(domaine,fichier,section,condition,ordre,langue,dynamique,contenu,source_id)
  VALUES(?,?,?,?,?,?,?,?,?)`);
const bilan: Record<string, unknown> = {};

db.exec('BEGIN');
for (const [dossier, langue, source] of [['Latin', 'la', 'do-latin'], ['Francais', 'fr', 'do-francais']]) {
  if (!retenues.some(s => s.id === source)) continue;
  const c = new Corpus(www, dossier);
  let textes = 0, dependantsDuJour = 0;
  for (const [dom, dirs] of Object.entries(DOSSIERS)) for (const d of dirs) {
    const racine = join(www, dom, dossier), base = join(racine, d);
    if (!existsSync(base)) continue;
    for (const f of readdirSync(base, { recursive: true, encoding: 'utf8' }).sort()) {
      if (!f.endsWith('.txt')) continue;
      const fichier = relative(racine, join(base, f)).replace(/\\/g, '/').replace(/\.txt$/, '');
      const secs = c.sections(dom, fichier);
      const brut = c.lire(dom, fichier)?.find(s => s.nom === '__preamble');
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
  bilan[langue] = { textes, dependantsDuJour, renvoisManquants: c.manquants.size,
    substitutionsRefusees: [...c.substitutionsRefusees], exemples: [...c.manquants].slice(0, 25) };
}

// Calendrier : chaque édition ne note que ses changements par rapport à la précédente.
const kal = new Map<string, { fichier: string; titre: string; rang: string }[]>();
for (const a of ['1570', '1888', '1906', '1939', '1954', '1955', '1960'])
  for (const l of readFileSync(join(www, 'Tabulae/Kalendaria', `${a}.txt`), 'utf8').split(/\r?\n/)) {
    const p = l.split('=');
    if (!/^\d\d-\d\d$/.test(p[0]) || !p[1]) continue;
    if (p[1].startsWith('XXXXX')) { kal.delete(p[0]); continue; }
    kal.set(p[0], p[1].split('~').map((f, i) => ({
      fichier: `Sancti/${f.trim()}`, titre: p[2 + 2 * i] ?? '', rang: p[3 + 2 * i] ?? '' })));
  }
const insJour = db.prepare('INSERT INTO calendrier VALUES(?,?,?,?,?)');
for (const [j, es] of [...kal].sort()) es.forEach((e, i) => insJour.run(j, i, e.fichier, e.titre, e.rang));
db.exec("COMMIT; VACUUM;");
bilan.joursAuCalendrier = kal.size;
console.log(JSON.stringify(bilan, null, 1));
db.close();
