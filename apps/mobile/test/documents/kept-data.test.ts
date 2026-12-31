// Ce que la documentation dit des données gardées, face au code : une page de vie privée périmée serait fausse.
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { formatBackup } from '../../src/backup/backup-file.ts';
import { collectBackup } from '../../src/backup/collect-backup.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { describeErased } from '../../src/screens/settings/my-data-words.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const findPath = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const readDocument = (name: string) => readFileSync(findPath(`../../../../docs/${name}`), 'utf8');
const joinWords = (text: string) => text.replace(/\s+/gu, ' ');
/** Un oui ou un non : un échec n'affiche pas tout le document. */
const says = (name: string, sentence: string) => joinWords(readDocument(name)).includes(sentence);

/** Chaque clé de la base des préférences, et la donnée que docs/vie-privee.md nomme pour elle. */
const KEPT_DATA: Readonly<Record<string, string>> = {
  'settings.v1': 'Réglages',
  'theme-before-church.v1': 'Réglages',
  'reading-position.v1': 'Position de lecture',
  'hour-place.v1': "Place dans l'office",
  'rosary-place.v1': 'Chapelet',
  'book-places.v1': 'Place dans les livres',
  'novenas.v1': 'Neuvaines',
  'reminders.v1': 'Rappels',
  'personal.v1': 'Moi',
  'bible-notes.v1': 'Bible',
  'bible-notes.v2': 'Bible',
  'book-notes.v1': 'Marques dans les livres',
  'diary.v1': 'Lectio et rappel de confession',
  'vault-erasure.v1': 'Examen et cahier',
  'churches-update.v1': 'Horaires des églises',
};

/** Mots de « Effacer mes données » pour chaque clé : effacer une donnée sans la nommer la ferait perdre par surprise. */
const ERASED_WORDS: Readonly<Record<string, readonly string[]>> = {
  'settings.v1': ['Vos réglages', 'votre diocèse', 'les noms saisis au canon'],
  'theme-before-church.v1': ['Vos réglages'],
  'reading-position.v1': ['votre place dans la messe'],
  'hour-place.v1': ['dans l’office'],
  'rosary-place.v1': ['dans le chapelet'],
  'book-places.v1': ['dans vos livres'],
  'novenas.v1': ['vos neuvaines'],
  'reminders.v1': ['vos rappels'],
  'personal.v1': ['votre prénom', 'votre image', 'vos favoris', 'vos intentions', 'vos jours de prière'],
  'bible-notes.v1': ['vos versets', 'leurs notes'],
  'bible-notes.v2': ['vos versets', 'leurs notes', 'dans la Bible'],
  'book-notes.v1': ['vos passages des livres et leurs notes'],
  'diary.v1': [
    ...['votre lectio divina', 'le commentaire choisi', 'votre rappel de confession'],
    'le lieu d’où vous cherchez une église',
  ],
  'churches-update.v1': ['les horaires de confession mis à jour'],
  // Ce que garde le coffre.
  'vault-erasure.v1': ['votre examen', 'votre cahier', 'la date de votre dernière confession'],
};

/** Clés écrites dans le code : « 'novenas.v1' ». */
function listStorageKeys(): string[] {
  const sources = readdirSync(findPath('../../src'), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/u.test(name))
    .map((name) => readFileSync(findPath(`../../src/${name.replaceAll('\\', '/')}`), 'utf8'));
  return [...new Set(sources.flatMap((text) => text.match(/(?<=')[a-z-]+\.v\d+(?=')/gu) ?? []))].sort();
}

/** Première case de chaque ligne des tableaux. */
const listRowNames = (text: string) => [...text.matchAll(/^\| ([^|]+) \|/gmu)].map(([, name]) => name ?? '');

describe('docs/vie-privee.md', () => {
  const [today = '', planned = ''] = readDocument('vie-privee.md').split('\n## Prévu\n');

  it('chaque donnée que le code garde a sa ligne parmi ce qui existe', () => {
    expect(listStorageKeys()).toEqual(Object.keys(KEPT_DATA).sort());
    expect(listRowNames(today)).toEqual(expect.arrayContaining([...new Set(Object.values(KEPT_DATA))]));
  });

  it('« Prévu » n’annonce pas ce qui existe déjà, et dit la part des rappels qui existe', () => {
    const names = listRowNames(planned);
    expect(names).toContain("Notes sur la messe et l'office");
    const coded =
      /réglages|position de lecture|chapelet|neuvaine|sauvegarde|bible|surlignage|intention|favori/iu;
    expect(names.filter((name) => coded.test(name))).toEqual([]);
    expect(names).toContain('Rappels');
    const exception =
      "sauf une part des rappels : ceux d'une sauvegarde restaurée sont déjà gardés dans la base des préférences";
    expect(joinWords(planned).includes(exception), exception).toBe(true);
  });
});

it('« Effacer mes données » nomme chaque donnée que le code garde', () => {
  expect(Object.keys(ERASED_WORDS).sort()).toEqual(listStorageKeys());
  const sentence = describeErased(true);
  for (const words of Object.values(ERASED_WORDS).flat()) expect(sentence, words).toContain(words);
});

describe('la sauvegarde', () => {
  it('le fichier porte ce que la page dit « Dedans », et rien de ce qu’elle dit « Dehors »', () => {
    const { store } = createMemoryStore();
    const text = formatBackup(collectBackup(store, DEFAULT_SETTINGS, null), '2026-12-26');
    expect(Object.keys(JSON.parse(text).data)).toEqual([
      ...['settings', 'reminders', 'novenas'],
      ...['personal', 'bibleNotes', 'bookNotes', 'diary'],
    ]);
    const page = joinWords(readDocument('vie-privee.md'));
    const [, inside = ''] = page.split('- Dedans : ');
    const [kept = '', left = ''] = inside.split('Dehors : ');
    for (const words of ['réglages', 'rappels', 'neuvaines', '« Moi »', 'Bible', 'livres', 'notes']) {
      expect(kept, words).toContain(words);
    }
    expect(left).toMatch(/^la place dans la messe, dans l'office, dans le chapelet et dans les livres\./u);
  });
});

describe('le fichier choisi sur Android', () => {
  it('l’app garde aussi le droit d’y écrire, si le téléphone l’accorde : la page et l’ADR le disent', () => {
    // Si une mise à jour d'expo-file-system change ces lignes, relire les deux phrases avant de changer ce test.
    const module = createRequire(import.meta.url).resolve('expo-file-system/package.json');
    const contract = 'android/src/main/java/expo/modules/filesystem/FilePickerContract.kt';
    const code = joinWords(readFileSync(module.replace(/package\.json$/u, contract), 'utf8'));
    expect(code).toContain(
      'intent.flags.and((Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION))',
    );
    expect(code).toContain('takePersistableUriPermission(it, takeFlags)');
    const sentence =
      "le droit de relire ce fichier-là, et de le modifier si le téléphone l'accorde ; elle ne se sert d'aucun des deux";
    const documents = ['vie-privee.md', 'decisions/0012-devotions-et-rappels.md'];
    expect(documents.filter((name) => !says(name, sentence))).toEqual([]);
  });
});

describe('docs/parcours-utilisateur.md', () => {
  it('dit que Réglages nomme les rappels venus d’une sauvegarde', () => {
    // Le code : describeBackup, describeReplacement et describeErasure, dans my-data-words.test.ts.
    const sentence = "aucun écran n'en propose ; Réglages ne les nomme que s'ils viennent d'une sauvegarde";
    expect(says('parcours-utilisateur.md', "aucun écran n'en parle")).toBe(false);
    expect(says('parcours-utilisateur.md', sentence), sentence).toBe(true);
  });
});
