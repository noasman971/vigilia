import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { vero, traiterLignes } from '../src/conditions.ts';
import { PUBLIABLES } from '../src/sources.ts';

const db = new DatabaseSync(fileURLToPath(new URL('../donnees/public.sqlite', import.meta.url)), { readOnly: true });
const un = (sql: string, ...p: string[]) => db.prepare(sql).get(...p) as Record<string, any>;
const texte = (d: string, f: string, s: string) =>
  un("SELECT contenu FROM textes WHERE domaine=? AND fichier=? AND section=? AND langue='la'", d, f, s)?.contenu as string;

test('conditions : 1960 oui, autres rites non, jour inconnu', () => {
  assert.equal(vero('rubrica 196'), true);
  assert.equal(vero('rubrica 1570 aut rubrica 1960'), true);
  assert.equal(vero('rubrica cisterciensis'), false);
  assert.equal(vero('nisi rubrica 196'), false);
  assert.equal(vero('communi Summorum Pontificum'), true);
  assert.equal(vero('tempore paschali'), null);
  assert.equal(vero('tempore paschali', { sujets: { tempore: 'Octava Paschæ' } }), true);
});

test('« sed rubrica » remplace la ligne précédente', () => {
  assert.deepEqual(traiterLignes(['ancien', '(sed rubrica 196)', 'nouveau']).lignes, ['nouveau']);
  assert.deepEqual(traiterLignes(['ancien', '(sed rubrica cisterciensis)', 'autre', 'fin']).lignes, ['ancien', 'fin']);
});

test('base publique : aucun texte aux droits non clarifiés', () => {
  const { n } = un(`SELECT count(*) n FROM textes t JOIN sources s ON s.id=t.source_id
    WHERE s.statut NOT IN (${PUBLIABLES.map(x => `'${x}'`).join(',')})`);
  assert.equal(n, 0);
  assert.equal(un("SELECT count(*) n FROM textes WHERE langue='fr'").n, 0);
});

test('calendrier 1960 : 7 octobre, Notre-Dame du Rosaire', () => {
  const j = un("SELECT * FROM calendrier WHERE jour='10-07' AND ordre=0");
  assert.equal(j.fichier, 'Sancti/10-07');
  assert.equal(j.titre, 'Festum Beatae Mariae Virginis a Rosario');
});

test('messe du 7 octobre : introït et évangile par renvoi', () => {
  assert.match(texte('missa', 'Sancti/10-07', 'Introitus'), /Gaudeámus omnes in Dómino/);
  assert.doesNotMatch(texte('missa', 'Sancti/10-07', 'Evangelium'), /@|⟦/);
});

test('fêtes du calendrier : pas de renvoi cassé', () => {
  const { n } = un(`SELECT count(*) n FROM textes t JOIN calendrier c ON c.fichier=t.fichier WHERE t.contenu LIKE '%⟦manquant%'`);
  assert.equal(n, 0);
});
