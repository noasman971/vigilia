// Lignes factices de l'oracle : aucun texte liturgique, des noms de fichiers et des titres inventés.
import type { MassDayLine, OfficeDayLine, ProperLine } from '../../src/liturgy/oracle-line.ts';

/** Champs communs, inventés. */
function createDayFields(date: string) {
  return {
    schema: 2 as const,
    date,
    winner: 'Sancti/99-01.txt',
    rank: '5',
    rankLine: 'Titulus fictus;;Duplex;;5;;ex C99',
    classLabel: 'II. classis',
    title: 'Titulus fictus',
    color: 'white',
    commune: 'Commune/C99.txt',
    communeType: 'ex',
    week: 'Pent99',
    temporal: 'Pent99-3',
    dayOfWeek: 3,
    rule: ['ex C99;', '9 lectiones'],
    error: null,
  };
}

/** Une ligne de l'office, factice. */
export function createOfficeLine(date: string, overrides: Partial<OfficeDayLine> = {}): OfficeDayLine {
  return {
    ...createDayFields(date),
    domain: 'horas',
    massNumber: null,
    commemorations: [{ key: '8901', source: 'getcommemoratio:Sancti/99-01t.txt' }],
    ...overrides,
  };
}

/** Une ligne de la messe, factice. */
export function createMassLine(date: string, overrides: Partial<MassDayLine> = {}): MassDayLine {
  return {
    ...createDayFields(date),
    domain: 'missa',
    massNumber: 1,
    massCount: 1,
    massChoice: null,
    commemorations: [{ key: '1001', source: 'Sancti/99-01t.txt', code: 2 }],
    gloria: true,
    credo: false,
    isFullText: false,
    preface: 'Communis',
    communicantes: 'C-common1962',
    hancIgitur: null,
    dismissal: 'ite',
    lastGospel: 'Initium',
    coronatio: false,
    ...overrides,
  };
}

/** Une ligne des propres, factice (texte de remplissage). */
export function createProperLine(date: string, overrides: Partial<ProperLine> = {}): ProperLine {
  return {
    schema: 2,
    date,
    domain: 'missa',
    massNumber: 1,
    section: 'Introitus',
    winner: 'Sancti/99-01.txt',
    text: 'Textus primus.',
    source: {
      function: 'introitus',
      items: [{ type: 'Introitus', branch: 'winner', file: 'Sancti/99-01', section: 'Introitus' }],
    },
    error: null,
    ...overrides,
  };
}

/** Une ligne JSON, clés triées comme JSON::PP canonique. */
export function toCanonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).sort(([left], [right]) => (left < right ? -1 : 1));
  return Object.fromEntries(entries.map(([key, item]) => [key, sortKeys(item)]));
}
