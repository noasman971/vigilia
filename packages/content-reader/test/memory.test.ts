// Données en mémoire : mêmes règles que la lecture de la base. Textes de remplissage seulement.
import { describe, expect, test } from 'vitest';
import { CONTENT_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import {
  COMMENT_FILE,
  createMemoryCalendarData,
  createMemoryTextLookup,
  makeHeadersKey,
  MEMORY_CONTENT_FINGERPRINT,
  type FixedCalendarEntry,
  type MemoryText,
} from '../src/index.ts';

const TEXTS: readonly MemoryText[] = [
  { domain: 'missa', file: 'Sancti/10-07', section: 'Rank', text: 'Festum exempli;;Duplex;;5' },
  { domain: 'missa', file: 'Sancti/10-07', section: 'Introitus', text: 'Textus primus' },
  { domain: 'missa', file: 'Sancti/10-07', section: 'Oratio', text: 'Textus secundus' },
  {
    domain: 'missa',
    file: 'Sancti/10-07',
    section: 'Oratio',
    variantCondition: 'rubrica 1960',
    text: 'Textus tertius',
  },
  {
    domain: 'missa',
    file: 'Sancti/10-07',
    section: 'Commemoratio Oratio',
    text: '@Sancti/10-07b',
    isDayDependent: true,
  },
  { domain: 'missa', file: 'Sancti/10-07', section: 'Introitus', language: 'fr', text: 'Texte premier' },
  { domain: 'horas', file: 'Sancti/10-07', section: 'Rank', text: 'Festum exempli;;Duplex;;5' },
  {
    domain: 'horas',
    file: 'Sancti/10-07',
    section: 'Rank',
    variantCondition: 'rubrica 1960',
    text: 'Festum;;;;4',
  },
  { domain: 'horas', file: COMMENT_FILE, section: 'Festa', text: 'Classis prima\nClassis secunda' },
  { domain: 'horas', file: COMMENT_FILE, section: 'Menses', text: 'Mensis' },
  { domain: 'missa', file: 'Sancti/gallice', section: 'Rank', language: 'fr', text: 'Fête;;;;3' },
];

function entry(monthDay: string, position: number, file: string): FixedCalendarEntry {
  return { monthDay, position, file, title: `Titulus ${file}`, rank: '5', sourceId: 'do-latin' };
}

describe('createMemoryCalendarData', () => {
  const data = createMemoryCalendarData({
    texts: TEXTS,
    fixedEntries: [
      entry('10-07', 1, 'Sancti/10-07b'),
      entry('01-00', 0, 'Sancti/01-00'),
      entry('10-07', 0, 'Sancti/10-07'),
    ],
    temporalSubstitutions: [['Tempora/Quad5-5', 'Tempora/Quad5-5Feria']],
  });

  test('valeurs par défaut : version courante, empreinte factice', () => {
    expect(data.schemaVersion).toBe(CONTENT_DATABASE_SCHEMA_VERSION);
    expect(data.contentFingerprint).toBe(MEMORY_CONTENT_FINGERPRINT);
    expect(data.contentFingerprint).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  test('fêtes fixes groupées par jour, la principale d’abord ; « 01-00 » gardé tel quel', () => {
    expect(data.fixedEntries.get('10-07')?.map((item) => item.file)).toEqual([
      'Sancti/10-07',
      'Sancti/10-07b',
    ]);
    expect(data.fixedEntries.get('01-00')?.map((item) => item.file)).toEqual(['Sancti/01-00']);
    expect(data.fixedEntries.has('01-01')).toBe(false);
  });

  test('remplacements du temporal', () => {
    expect([...data.temporalSubstitutions]).toEqual([['Tempora/Quad5-5', 'Tempora/Quad5-5Feria']]);
  });

  test('en-têtes : chaque fichier latin, sections du motif seulement, variantes dans l’ordre', () => {
    expect([...data.headers.keys()].sort()).toEqual(
      ['horas:Psalterium/Comment', 'horas:Sancti/10-07', 'missa:Sancti/10-07'].sort(),
    );
    const missa = data.headers.get(makeHeadersKey('missa', 'Sancti/10-07'));
    expect(missa?.sectionNames).toEqual(['Commemoratio Oratio', 'Introitus', 'Oratio', 'Rank']);
    expect([...(missa?.sections.keys() ?? [])]).toEqual(['Rank', 'Commemoratio Oratio']);
    expect(missa?.sections.get('Commemoratio Oratio')).toEqual([
      { variantCondition: '', text: '@Sancti/10-07b', isDayDependent: true },
    ]);
    const horas = data.headers.get(makeHeadersKey('horas', 'Sancti/10-07'));
    expect(horas?.sections.get('Rank')?.map((variant) => variant.variantCondition)).toEqual([
      '',
      'rubrica 1960',
    ]);
  });

  test('un fichier sans texte latin n’a pas d’en-têtes', () => {
    expect(data.headers.has(makeHeadersKey('missa', 'Sancti/gallice'))).toBe(false);
  });

  test('Psalterium/Comment : toutes ses sections', () => {
    expect([...data.commentSections.keys()]).toEqual(['Festa', 'Menses']);
    expect(data.commentSections.get('Festa')?.[0]?.text).toBe('Classis prima\nClassis secunda');
  });

  test('refuse deux textes de même clé', () => {
    const first = TEXTS[0];
    if (first === undefined) throw new Error('fixture vide');
    expect(() => createMemoryCalendarData({ texts: [first, first] })).toThrow(/Texte en double/);
  });

  test('sans rien : instantané vide', () => {
    const empty = createMemoryCalendarData({});
    expect(empty.headers.size + empty.fixedEntries.size + empty.commentSections.size).toBe(0);
    expect(empty.temporalSubstitutions.size).toBe(0);
  });
});

describe('createMemoryTextLookup', () => {
  const texts = createMemoryTextLookup(TEXTS);

  test('variantes dans l’ordre donné ; langue respectée', () => {
    expect(
      texts.findVariants('missa', 'Sancti/10-07', 'Oratio', 'la').map((variant) => variant.text),
    ).toEqual(['Textus secundus', 'Textus tertius']);
    expect(texts.findVariants('missa', 'Sancti/10-07', 'Introitus', 'fr')).toEqual([
      { variantCondition: '', text: 'Texte premier', isDayDependent: false },
    ]);
  });

  test('section absente : tableau vide, rien d’inventé', () => {
    expect(texts.findVariants('missa', 'Sancti/10-07', 'Graduale', 'la')).toEqual([]);
    expect(texts.findVariants('horas', 'Sancti/10-07', 'Oratio', 'la')).toEqual([]);
    expect(texts.findVariants('missa', 'Sancti/10-07', 'Oratio', 'fr')).toEqual([]);
  });

  test('hasFile : fichier latin du domaine', () => {
    expect(texts.hasFile('missa', 'Sancti/10-07')).toBe(true);
    expect(texts.hasFile('horas', COMMENT_FILE)).toBe(true);
    expect(texts.hasFile('missa', COMMENT_FILE)).toBe(false);
    expect(texts.hasFile('missa', 'Sancti/gallice')).toBe(false);
  });
});
