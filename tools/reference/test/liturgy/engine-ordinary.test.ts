// Ordinaire du moteur sous la forme comparée : script, appels, morceaux mis bout à bout. Ordo de
// remplissage : les titres et les crochets de l'Ordo, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import { createMemoryCalendarData, createMemoryTextLookup } from '@vigilia/content-reader';
import {
  parseCivilDate,
  parseEngineSettings,
  planMass,
  type ComposedOrdinary,
  type MassOmission,
  type MassPart,
  type MassTextPiece,
} from '@vigilia/liturgy-engine';
import type { KeyFamily } from '../../src/liturgy/comparable-day.ts';
import { normalizeOrdinaryScript } from '../../src/liturgy/compare-ordinary.ts';
import { describeEngineOrdinary, joinOrdinaryPieces } from '../../src/liturgy/engine-ordinary.ts';
import { createEngineVigiliaSide } from '../../src/liturgy/engine-vigilia-side.ts';
import { collectVigiliaValues } from '../../src/liturgy/vigilia-side.ts';

const DATE = '2026-07-07';
const SETTINGS = { policy: 'divinum-officium', overrides: {} } as const;

const ORDO = [
  '# Incipit',
  'v. Textus primus.',
  '!*&Introibo',
  'v. Psalmus fictus.',
  '',
  '!*S',
  '# Incensatio',
  'v. Incensum fictum.',
  '',
  '# Introitus',
  '&introitus',
  '',
  '!! Gloria',
  '!*&GloriaM',
  'v. Hymnus fictus.',
  '',
  '# Canon',
  'v. Pro N.p (tunc dicit) textus.',
  '$Oratio ficta.',
  '',
].join('\n');

const own = (section: string, text: string) => ({
  domain: 'missa' as const,
  file: 'Sancti/07-07',
  section,
  text,
});

/** Base de remplissage : un formulaire, l'Ordo ci-dessus et une prière. */
function createFixture(rule: string) {
  const texts = [
    own('Rank', 'Titulus;;Duplex;;3'),
    { ...own('Rank', 'Titulus;;Duplex;;3'), domain: 'horas' as const },
    own('Rule', rule),
    own('Introitus', 'Introitus fictus.'),
    own('Prelude', 'Ante missam.\n_\nIterum.'),
    { ...own('__preamble', ORDO), file: 'Ordo/Ordo' },
    { ...own('Oratio ficta', 'Oratio e precibus.'), file: 'Ordo/Prayers' },
  ];
  const entry = { monthDay: '07-07', position: 0, file: 'Sancti/07-07', title: 'Titulus', rank: '3' };
  const data = createMemoryCalendarData({ fixedEntries: [{ ...entry, sourceId: 'test' }], texts });
  return { data, texts: createMemoryTextLookup(texts) };
}

function describeFixture(rule: string) {
  const settings = parseEngineSettings(SETTINGS);
  const { data, texts } = createFixture(rule);
  const plan = planMass(parseCivilDate(DATE), data, settings);
  return describeEngineOrdinary({ plan, massNumber: 1, data, texts, settings }).texts;
}

const piece = (text: string): MassTextPiece => ({
  kind: 'text',
  nature: 'ordinary',
  text,
  token: null,
  parentheses: 'rubric',
  sources: [],
  isJoined: false,
});

const omit = (item: MassOmission['item'], reason: MassOmission['reason']): MassOmission => ({
  kind: 'omission',
  item,
  reason,
  codeNumbers: [],
});

const part = (key: MassPart['key'], title: string | null, rest: Partial<MassPart> = {}): MassPart => ({
  key,
  title,
  nature: 'ordinary',
  blocks: [],
  omission: null,
  ...rest,
});

const joinParts = (...parts: MassPart[]) => joinOrdinaryPieces({ parts } as unknown as ComposedOrdinary);

describe('describeEngineOrdinary', () => {
  it('script : lignes de l’Ordo, appels à leur jeton, titres, paragraphe solennel sauté', () => {
    expect(normalizeOrdinaryScript(describeFixture('Gloria').script).split('\n')).toEqual([
      '#Incipit',
      'v. Textus primus.',
      'v. Psalmus fictus.',
      '#Introitus',
      '&introitus',
      '!! Gloria',
      'v. Hymnus fictus.',
      '#Canon',
      'v. Pro N. (tunc dicit) textus.',
      '$Oratio ficta',
    ]);
  });

  it('script : « !omit. » sous le Gloria omis ; partie ajoutée avant l’Ordo, coupée sur « _ »', () => {
    const lines = normalizeOrdinaryScript(describeFixture('no Gloria\nPrelude').script).split('\n');
    expect(lines.slice(0, 3)).toEqual(['Ante missam.', 'Iterum.', '#Incipit']);
    const gloria = lines.indexOf('!! Gloria');
    expect(lines.slice(gloria, gloria + 3)).toEqual(['!! Gloria', '!omit.', '#Canon']);
  });

  it('appels : hors des dix propres seulement', () => {
    expect([...describeFixture('Gloria').calls]).toEqual([['$Oratio ficta', 'Oratio e precibus.']]);
  });

  it('texte : morceaux dans l’ordre, propres et prières développés', () => {
    const { text } = describeFixture('Gloria');
    const expected = ['Textus primus', 'Introitus fictus', 'Hymnus fictus', 'Pro N.', 'Oratio e precibus'];
    const positions = expected.map((words) => text.indexOf(words));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual(positions.toSorted((left, right) => left - right));
    expect(text).not.toContain('Incensum fictum');
  });

  it('messe « Full text » : la partie ajoutée seule, aucun appel', () => {
    const { script, calls, text } = describeFixture('Full text');
    expect(normalizeOrdinaryScript(script)).toBe('Ante missam.\nIterum.');
    expect(calls.size).toBe(0);
    expect(text.replace(/[\s_]/gu, '')).toBe('Antemissam.Iterum.');
  });
});

describe('joinOrdinaryPieces', () => {
  it('titres de partie et de paragraphe, omission du psaume 42', () => {
    const blocks = [
      { title: null, items: [piece('Primus.'), omit('psalm-42', 'passiontide')] },
      { title: 'Incensatio', items: [piece('Secundus.'), omit('kiss-of-peace', 'low-mass')] },
    ];
    expect(joinParts(part('offertory', 'Offertorium', { blocks })).split('\n')).toEqual([
      '#Offertorium',
      'Primus.',
      '!omit. psalm',
      '#Incensatio',
      'Secundus.',
      '',
    ]);
  });

  it('partie omise : titre et « !omit. » pour le Gloria et le Credo du plan, rien pour les autres', () => {
    const omitted = (reason: MassOmission['reason']) => ({ omission: omit('part', reason) });
    expect(joinParts(part('gloria', 'Gloria', omitted('plan')))).toBe('!!Gloria\n!omit.');
    expect(joinParts(part('creed', 'Credo', omitted('plan')))).toBe('#Credo\n!omit.');
    expect(joinParts(part('last-gospel', null, omitted('plan')))).toBe('');
    expect(joinParts(part('foot-of-the-altar', 'Incipit', omitted('rule')))).toBe('');
  });

  it('partie sans texte ni omission : son titre reste, donc un écart face à DO', () => {
    expect(joinParts(part('incensation', 'Incensatio'))).toBe('#Incensatio');
  });
});

describe('côté du moteur (createEngineVigiliaSide)', () => {
  it('rend les trois clés de l’ordinaire, dans la forme de Divinum Officium', () => {
    const { data, texts } = createFixture('Gloria');
    const active = new Set<KeyFamily>([
      'missa.ordinary.script',
      'missa.ordinary.calls',
      'missa.ordinary.text',
    ]);
    const { values } = collectVigiliaValues(createEngineVigiliaSide(data, texts), DATE, SETTINGS, active);
    const read = (key: string) => values.get(`${DATE}|missa:1|ordinary.${key}`)?.value;
    expect(values.size).toBe(3);
    expect(read('script')).toContain('Pro N. (tunc dicit) textus.\n$Oratio ficta');
    expect(read('calls')).toBe('$Oratio ficta Oratio e precibus.');
    expect(read('text')).toContain('Pro N. (tunc dicit) textus. Oratio e precibus.');
  });
});
