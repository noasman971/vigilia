// `readPsalm` (lot L5) : versets, reprise de l'antienne, doxologie et ses exceptions, sans base.
import { describe, expect, it } from 'vitest';
import type { TestHeader } from '../../support/calendar-data.ts';
import type { HourAbsence } from '../../../src/office/office-types.ts';
import { ANTIPHON_RESUMPTION_MARK as MARK } from '../../../src/office/psalms/antiphon-resumption.ts';
import { parsePsalmReference } from '../../../src/office/psalms/psalm-reference.ts';
import {
  listPsalmItems,
  readPsalm,
  type PsalmOptions,
  type PsalmReading,
} from '../../../src/office/psalms/read-psalm.ts';
import {
  createPrayerContext,
  listNotedRules,
  psalmFile,
  TEST_PRAYERS,
  type TestPrayerOffice,
} from '../../support/office-prayers.ts';

const TEXTS: readonly TestHeader[] = [
  ...TEST_PRAYERS,
  psalmFile(8, [
    '8:1a Primus * versus.',
    '8:1b Altera  pars † ficta, ‡ dicta * mota.',
    '8:2 Secundus * versus.',
  ]),
  psalmFile(94, ['94:1 Venite ficti * omnes.', '$ant', '94:2 Secundus * versus.', '$ant']),
  psalmFile(210, ['(Canticum fictum * Lib. 3:57-88)', '3:57 Primus * versus.']),
  psalmFile(226, ['(Canticum fictum * Lib. 32:1-43)', '32:1 Primus * versus.', '32:2 Secundus * versus.']),
  psalmFile(231, ['(Canticum alterum * Lib. 1:68-79)', '1:68 Primus * versus.']),
  psalmFile(232, ['(Canticum tertium * Lib. 1:46-55)', '1:46 Primus * versus.']),
];

const contextOf = (office: TestPrayerOffice = {}, hasRequiem = false) =>
  createPrayerContext(office, TEXTS, hasRequiem);

function read(reference: string, context = contextOf(), options: PsalmOptions = {}): PsalmReading {
  const reading = readPsalm(parsePsalmReference(reference)!, context, options);
  if ('kind' in reading) throw new Error(`absent : ${reading.file}`);
  return reading;
}

describe('versets', () => {
  it('texte de la base, caractère pour caractère, avec sa source', () => {
    const { psalm } = read('8');
    expect(psalm).toEqual({
      kind: 'psalm',
      psalm: { number: 8, from: null, to: null },
      text: '8:1a Primus * versus.\n8:1b Altera  pars † ficta, ‡ dicta * mota.\n8:2 Secundus * versus.',
      doxology: 'gloria',
      sources: [
        {
          domain: 'horas',
          file: 'Psalterium/Psalmorum/Psalm8',
          section: '__preamble',
          variantCondition: '',
          lines: null,
          provenance: 'psalter',
        },
      ],
      heading: null,
      resumesAntiphon: false,
    });
  });

  it('part de psaume : ses lignes, et leur rang', () => {
    const { psalm } = read("8('1b'-2)");
    expect(psalm.text).toBe('8:1b Altera  pars † ficta, ‡ dicta * mota.\n8:2 Secundus * versus.');
    expect(psalm.sources[0]!.lines).toEqual([2, 3]);
  });

  it('cantique : titre à part, lieu des versets lus', () => {
    expect(read('226').psalm).toMatchObject({
      heading: { title: 'Canticum fictum', place: 'Lib. 32:1-43' },
      text: '32:1 Primus * versus.\n32:2 Secundus * versus.',
    });
    const part = read('226(1-1)').psalm;
    expect(part.heading?.place).toBe('Lib. 32:1-1');
    expect(part.sources[0]!.lines).toEqual([2, 2]);
  });

  it('psaume ou versets absents : une absence, jamais un texte ni une doxologie', () => {
    const absence: HourAbsence = {
      kind: 'absence',
      file: 'Psalterium/Psalmorum/Psalm9',
      section: '__preamble',
    };
    const context = contextOf();
    expect(readPsalm(parsePsalmReference('9')!, context)).toEqual(absence);
    const empty = readPsalm(parsePsalmReference('8(30-40)')!, context);
    expect(empty).toEqual({ ...absence, file: 'Psalterium/Psalmorum/Psalm8' });
    expect(listPsalmItems(absence)).toEqual([absence]);
  });
});

describe('reprise de l’antienne (CR n. 198)', () => {
  it('marque dans le texte, et règle notée une fois', () => {
    const context = contextOf();
    const { psalm } = read('8', context, { antiphon: 'Primus' });
    expect(psalm.text.split('\n')[0]).toBe(`8:1a Primus * ${MARK} versus.`);
    expect(psalm.resumesAntiphon).toBe(true);
    read('8', context, { antiphon: 'Primus' });
    expect(listNotedRules(context)).toEqual(['psalmody.antiphon-resumption']);
  });

  it('antienne qui couvre le verset : en tête du suivant', () => {
    const lines = read('8', contextOf(), { antiphon: ' Primus versus. ' }).psalm.text.split('\n');
    expect(lines[0]).toBe('8:1a Primus * versus.');
    expect(lines[1]).toMatch(/^8:1b \/:‡:\/ Altera {2}pars/u);
  });

  it('aucune antienne, antienne autre ou finie par « allelúja » : aucune marque', () => {
    for (const antiphon of [null, 'Aliud', 'Primus versus, allelúja.', '']) {
      const context = contextOf();
      expect(read('8', context, { antiphon }).psalm.resumesAntiphon).toBe(false);
      expect(listNotedRules(context)).toEqual([]);
    }
  });

  it('Magnificat : jamais, comme DO ; Benedictus : comme un psaume', () => {
    expect(read('232', contextOf(), { antiphon: 'Primus' }).psalm.resumesAntiphon).toBe(false);
    expect(read('231', contextOf(), { antiphon: 'Primus' }).psalm.resumesAntiphon).toBe(true);
  });

  it('psaume 94 : l’antienne à la place de « $ant », et rien sans elle', () => {
    expect(read('94', contextOf(), { antiphon: ' Venite * omnes. ' }).psalm.text.split('\n')).toEqual([
      '94:1 Venite ficti * omnes.',
      'Ant. Venite * omnes.',
      '94:2 Secundus * versus.',
      'Ant. Venite * omnes.',
    ]);
    expect(read('94').psalm.text).toContain('\n$ant\n');
  });
});

describe('doxologie (CR n. 201)', () => {
  const TRIDUUM: TestPrayerOffice = { week: 'Quad6', dayOfWeek: 5, file: 'Tempora/Quad6-5', side: 2 };

  it('Gloria Patri, après chaque psaume et cantique', () => {
    expect(read('8').doxology).toMatchObject({
      kind: 'text',
      token: '&Gloria',
      text: 'V. Gloria ficta.\nR. Sicut fictum.',
    });
    expect(listPsalmItems(read('231')).map(({ kind }) => kind)).toEqual(['psalm', 'text']);
  });

  it('Benedicite : aucune, et la règle est notée ; « &psalm(8,1) » : aucune, sans règle', () => {
    const context = contextOf();
    const reading = read('210', context);
    expect(reading.doxology).toBeNull();
    expect(reading.psalm.doxology).toBe('none');
    expect(listPsalmItems(reading)).toEqual([reading.psalm]);
    expect(listNotedRules(context)).toEqual(['psalmody.benedicite-without-gloria']);

    const without = contextOf();
    expect(read('8', without, { hasDoxology: false }).doxology).toBeNull();
    expect(listNotedRules(without)).toEqual([]);
  });

  it('office des défunts : Requiem', () => {
    const context = contextOf({}, true);
    const { psalm, doxology } = read('8', context);
    expect(psalm.doxology).toBe('requiem');
    expect(doxology).toMatchObject({ kind: 'text', text: 'V. Requies ficta.\nR. Et lux ficta.' });
    expect(listNotedRules(context)).toEqual(['psalmody.requiem-instead-of-gloria']);
    expect(read('210', contextOf({}, true)).doxology).toBeNull();
  });

  it('triduum : une omission visible, avec l’avis de la base et la partie de l’heure', () => {
    const omission = {
      kind: 'omission',
      reason: 'office',
      codeNumbers: ['201'],
      token: '&Gloria',
      notice: 'Omissio ficta',
    };
    const context = contextOf({ ...TRIDUUM, hour: 'lauds' });
    const { psalm, doxology } = read('8', context);
    expect(psalm.doxology).toBe('none');
    expect(doxology).toEqual({ ...omission, part: 'psalmody' });
    expect(read('231', context).doxology).toEqual({ ...omission, part: 'gospel-canticle' });
    expect(read('8', contextOf({ ...TRIDUUM, hour: 'matins' })).doxology).toMatchObject({ part: 'nocturns' });
    expect(listNotedRules(context)).toEqual(['psalmody.triduum-without-gloria']);
  });
});
