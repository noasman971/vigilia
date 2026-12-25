// Catalogue des prières : clés stables, adresses de docs/devotions.md, aucun texte latin recopié.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { findPrayer, getPrayer, PRAYER_GROUPS, PRAYERS } from '../../src/devotions/prayer-catalogue.ts';

const readFile = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const ids = PRAYERS.map(({ id }) => id);

describe('catalogue', () => {
  test('les clés publiées ne changent pas', () => {
    // Elles sont dans les liens, les rappels et les sauvegardes : en ajouter, jamais en ôter ni en renommer.
    expect(ids).toEqual([
      ...['pater', 'ave', 'gloria-patri', 'credo', 'confiteor', 'te-deum', 'te-decet'],
      ...['jam-lucis', 'domine-deus', 'dirigere', 'te-lucis', 'salva-nos', 'visita'],
      ...['salve-regina', 'regina-caeli', 'alma-advent', 'alma-christmas', 'ave-regina', 'sub-tuum'],
      ...['ave-maris-stella', 'stabat-mater', 'veni-creator', 'veni-sancte-spiritus', 'deus-qui-corda'],
      ...['pange-lingua', 'tantum-ergo', 'o-salutaris', 'o-sacrum-convivium', 'deus-qui-nobis', 'adoro-te'],
      ...['sancte-michael', 'angeli-custodes', 'te-joseph', 'requiem', 'fidelium-deus'],
      ...['gratiarum-actio', 'gratias-tibi-ago', 'transfige', 'asperges', 'vidi-aquam'],
      ...['ante-officium', 'post-officium'],
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('chaque clé est dans docs/devotions.md, et aucune prière en attente n’est proposée', () => {
    const document = readFile('../../../../docs/devotions.md');
    expect(ids.filter((id) => !document.includes(`\`${id}\``))).toEqual([]);
    // Les prières du tableau à la clé écrite qui attendent l'office (lot D11).
    const waiting = ['in-manus-tuas', 'magnificat', 'de-profundis', 'litaniae-sanctorum'];
    expect(waiting.map(findPrayer)).toEqual([null, null, null, null]);
  });

  test('les groupes se suivent dans l’ordre de la liste, sans revenir', () => {
    const met = PRAYERS.map(({ group }) => group).filter((group, index, all) => group !== all[index - 1]);
    expect(met).toEqual(PRAYER_GROUPS);
  });

  test('l’ordre de plusieurs morceaux est celui des gabarits de l’office', () => {
    // `horas` `Ordinarium/Prima`, l. 48-50 et 76-77 ; `Ordinarium/Completorium`, l. 58-60 (docs/devotions.md).
    const severalParts = PRAYERS.filter(({ parts }) => parts.length > 1);
    expect(severalParts.map(({ id, parts }) => [id, ...parts.map(({ section }) => section)])).toEqual([
      ['domine-deus', 'Oremus', 'oratio_Domine', 'Per Dominum'],
      ['dirigere', 'dirigere', 'Amen'],
      ['visita', 'Oremus', 'Oratio Visita_', 'Per Dominum'],
    ]);
  });

  test('aucune lettre à accent de lecture : signe d’un texte latin recopié', () => {
    const source = readFile('../../src/devotions/prayer-catalogue.ts').normalize('NFC');
    expect(source.match(/[áíóúýǽ]/giu)).toBeNull();
  });
});

describe('findPrayer', () => {
  test('rend la prière d’une clé, ou rien', () => {
    expect(findPrayer('salve-regina')).toBe(getPrayer('salve-regina'));
    expect(findPrayer('salve-regina')).toMatchObject({ title: 'Salve Regina', group: 'virgin' });
    expect(findPrayer('')).toBeNull();
    expect(findPrayer('toString')).toBeNull();
    // @ts-expect-error Une clé mal écrite dans le code est refusée au typage, avant l'exécution.
    expect(() => getPrayer('salve')).toThrow('salve');
  });
});
