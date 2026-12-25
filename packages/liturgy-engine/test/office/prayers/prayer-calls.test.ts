// Prières « $… » et « &… » de l'office (lot L5), sans base. Prières de remplissage.
import { describe, expect, it } from 'vitest';
import { expandPrayer, splitHourText, splitHourTexts } from '../../../src/office/prayers/expand-prayer.ts';
import {
  PRAYER_FUNCTION_NAMES,
  readPrayerCall,
  type PrayerCircumstances,
} from '../../../src/office/prayers/prayer-calls.ts';
import type { PrayerContext } from '../../../src/office/prayers/prayer-context.ts';
import {
  createPrayerContext,
  listNotedRules,
  prayer,
  psalmFile,
  TEST_PRAYERS,
} from '../../support/office-prayers.ts';

function textOf(context: PrayerContext, token: string, circumstances?: PrayerCircumstances): string | null {
  const value = readPrayerCall(context, token, circumstances);
  return value.kind === 'text' ? value.text : null;
}

describe('« Allelúja » du début de l’heure', () => {
  it('première ligne ; seconde de la Septuagésime à la Semaine sainte', () => {
    expect(textOf(createPrayerContext(), '&Alleluia')).toBe('v. Allelúja.');
    const lent = createPrayerContext({ week: 'Quad3' });
    expect(readPrayerCall(lent, '&Alleluia')).toMatchObject({
      text: 'v. Laus ficta.',
      sources: [{ section: 'Alleluia', lines: [2, 2], provenance: 'ordinary' }],
    });
    expect(listNotedRules(lent)).toEqual(['psalmody.laus-tibi']);
  });

  it('section trop courte : une absence', () => {
    const context = createPrayerContext({ week: 'Quad3' }, [prayer('Alleluia', 'v. Allelúja.')]);
    expect(readPrayerCall(context, '&Alleluia').kind).toBe('absence');
  });
});

describe('Benedicamus Domino', () => {
  const DOUBLE = 'V. Versus fictus, allelúja, allelúja.\nR. Responsum fictum, allelúja, allelúja.';
  const SINGLE = 'V. Versus fictus.\nR. Responsum fictum.';

  it('octave de Pâques : Laudes et Vêpres seulement', () => {
    const inHour = (hour: 'lauds' | 'vespers' | 'terce', week = 'Pasc0') =>
      textOf(createPrayerContext({ hour, week }), '&Benedicamus_Domino');
    expect([inHour('lauds'), inHour('vespers'), inHour('terce')]).toEqual([DOUBLE, DOUBLE, SINGLE]);
    expect(inHour('lauds', 'Pasc1')).toBe(SINGLE);
  });

  it('Vêpres de la veille de la Septuagésime ; règle notée', () => {
    const context = createPrayerContext({ side: 1, dayOfWeek: 6, week: 'Quadp1' });
    expect(textOf(context, '&Benedicamus_Domino')).toBe(DOUBLE);
    expect(listNotedRules(context)).toEqual(['psalmody.benedicamus-alleluia']);
  });

  it('« Alleluia Duplex » absent : une absence, pas un texte incomplet', () => {
    const context = createPrayerContext({ week: 'Pasc0' }, [prayer('Benedicamus Domino', 'V. Versus.')]);
    expect(readPrayerCall(context, '&Benedicamus_Domino')).toMatchObject({
      kind: 'absence',
      section: 'Alleluia Duplex',
    });
  });
});

describe('Dominus vobiscum (CR n. 247)', () => {
  const PRIEST = 'V. Salutatio ficta.\nR. Responsio ficta.';
  const LAY = 'V. Exauditio ficta.\nR. Clamor fictus.';
  const NOTICE = '/:avis fictus:/';

  it.each<[string, PrayerCircumstances | undefined, string]>([
    ['&Dominus_vobiscum', undefined, LAY],
    ['&Dominus_vobiscum', { followsPreces: true }, LAY],
    ['&Dominus_vobiscum', { isPriest: true }, PRIEST],
    ['&Dominus_vobiscum1', undefined, LAY],
    ['&Dominus_vobiscum1', { followsPreces: true }, NOTICE],
    ['&Dominus_vobiscum1', { isPriest: true, followsPreces: true }, PRIEST],
    ['&Dominus_vobiscum2', undefined, NOTICE],
    ['&Dominus_vobiscum2', { isPriest: true }, PRIEST],
  ])('%s, %j', (token, circumstances, expected) => {
    expect(textOf(createPrayerContext(), token, circumstances)).toBe(expected);
  });
});

describe('Gloria Patri des répons et de l’invitatoire', () => {
  const passiontide = (file = 'Tempora/Quad5-2') =>
    createPrayerContext({ week: 'Quad5', file, hour: 'matins' });

  it('dit d’ordinaire ; Requiem aux défunts', () => {
    expect(textOf(createPrayerContext(), '&Gloria1')).toBe('V. Gloria brevis ficta.');
    expect(textOf(createPrayerContext(), '&Gloria2')).toBe('V. Gloria ficta.\nR. Sicut fictum.');
    const dead = createPrayerContext({}, TEST_PRAYERS, true);
    for (const token of ['&Gloria', '&Gloria1', '&Gloria2']) {
      expect(textOf(dead, token)).toBe('V. Requies ficta.\nR. Et lux ficta.');
    }
  });

  it('omis au temps de la Passion : partie, raison, numéros du Code', () => {
    const context = passiontide();
    expect(readPrayerCall(context, '&Gloria1')).toEqual({
      kind: 'omission',
      part: 'nocturns',
      reason: 'season',
      codeNumbers: ['230', '245'],
      token: '&Gloria1',
      notice: 'Omissio ficta',
    });
    expect(readPrayerCall(context, '&Gloria2')).toMatchObject({ part: 'invitatory', codeNumbers: [] });
    expect(listNotedRules(context)).toEqual([
      'psalmody.passiontide-responsory-without-gloria',
      'psalmody.passiontide-invitatory-without-gloria',
    ]);
    const terce = createPrayerContext({ week: 'Quad5', file: 'Tempora/Quad5-2', hour: 'terce' });
    expect(readPrayerCall(terce, '&Gloria1')).toMatchObject({ part: 'short-responsory' });
  });

  it('avis absent de la base : `null`, jamais inventé', () => {
    const context = createPrayerContext({ week: 'Quad5', file: 'Tempora/Quad5-2' }, []);
    expect(readPrayerCall(context, '&Gloria1')).toMatchObject({ kind: 'omission', notice: null });
  });

  it('un saint au temps de la Passion garde celui des répons', () => {
    expect(textOf(passiontide('Sancti/03-25'), '&Gloria1')).toBe('V. Gloria brevis ficta.');
  });
});

describe('autres appels', () => {
  const texts = [
    ...TEST_PRAYERS,
    prayer('Domine labia', 'V. Labia ficta.'),
    prayer('Deus in adjutorium', 'V. Adjutorium fictum.'),
    prayer('Te Deum', 'v. Laus longa ficta.'),
    prayer('Pater totum fictum', '$rubrica Pater ficta\n\n$Pater fictum.\n'),
    prayer('Circulus', 'Ante.\n$Circulus\nPost.'),
    prayer('Cum psalmo', '&psalm(8)\n&psalm(8,1)'),
    psalmFile(8, ['8:1 Primus * versus.']),
    {
      domain: 'horas',
      file: 'Psalterium/Common/Rubricae',
      section: 'Pater ficta',
      text: '/:secreto ficto:/',
    },
    {
      domain: 'horas',
      file: 'Psalterium/Special/Preces',
      section: 'Preces feriales fictae',
      text: 'V. Prex ficta.\nR. Vox ficta.',
    },
  ] as const;
  const context = createPrayerContext({}, texts);
  const kindsAndTexts = (token: string) =>
    expandPrayer(context, token).map((item) => ('text' in item ? item.text : item.kind));

  it('« $Nom », « $rubrica », « $Preces » : chacun son fichier', () => {
    expect(textOf(context, '$Pater fictum')).toBe('v. Oratio ficta.\nR. Fiat fictum.');
    expect(textOf(context, '$rubrica Pater ficta')).toBe('/:secreto ficto:/');
    expect(textOf(context, '$Preces feriales fictae')).toBe('V. Prex ficta.\nR. Vox ficta.');
    // Même accès que les propres (`readFileText`) : même provenance, celle du psautier.
    expect(expandPrayer(context, '$Preces feriales fictae')).toMatchObject([
      { sources: [{ file: 'Psalterium/Special/Preces', provenance: 'psalter' }] },
    ]);
  });

  it('fonctions qui rendent une section, et Divinum auxilium', () => {
    expect(textOf(context, '&Domine_labia')).toBe('V. Labia ficta.');
    expect(textOf(context, '&Deus_in_adjutorium')).toBe('V. Adjutorium fictum.');
    // Sans la ligne « !Te Deum » que DO ajoute : le titre revient au bloc des Matines (lot L13).
    expect(textOf(context, '&teDeum')).toBe('v. Laus longa ficta.');
    expect(textOf(context, '&Divinum_auxilium')).toBe('V. Auxilium fictum.\nR. Fiat.');
  });

  it('nom inconnu : une absence qui le nomme', () => {
    expect(readPrayerCall(context, '$Ignota')).toEqual({
      kind: 'absence',
      file: 'Psalterium/Common/Prayers',
      section: 'Ignota',
    });
    expect(readPrayerCall(context, '&lectio')).toMatchObject({ kind: 'absence', section: '&lectio' });
    expect(PRAYER_FUNCTION_NAMES).not.toContain('&special');
  });

  it('appels imbriqués développés à leur place, sans lignes vides au bord', () => {
    expect(kindsAndTexts('$Pater totum fictum')).toEqual([
      '/:secreto ficto:/',
      'v. Oratio ficta.\nR. Fiat fictum.',
    ]);
    expect(expandPrayer(context, '$Pater totum fictum')).toMatchObject([
      { token: '$rubrica Pater ficta' },
      { token: '$Pater fictum' },
    ]);
  });

  it('appel qui se contient : arrêté, et visible', () => {
    const items = kindsAndTexts('$Circulus');
    expect(items).toContain('Ante.\n$Circulus\nPost.');
    expect(items.length).toBeLessThan(20);
  });

  it('psaumes appelés par une prière, avec et sans doxologie', () => {
    expect(kindsAndTexts('$Cum psalmo')).toEqual([
      '8:1 Primus * versus.',
      'V. Gloria ficta.\nR. Sicut fictum.',
      '8:1 Primus * versus.',
    ]);
  });

  it('texte de l’heure coupé à ses appels, origine gardée', () => {
    const origin = { token: null, parentheses: 'rubric', sources: [] } as const;
    const items = splitHourText(context, 'Primus.\n&Gloria\n\nSecundus.', origin);
    expect(items).toMatchObject([
      { text: 'Primus.', token: null },
      { text: 'V. Gloria ficta.\nR. Sicut fictum.', token: '&Gloria' },
      { text: 'Secundus.', token: null },
    ]);
    expect(splitHourText(context, '\n \n', origin)).toEqual([]);
  });

  describe('antienne juste avant un psaume (`resolve_refs`)', () => {
    const origin = { token: null, parentheses: 'rubric', sources: [] } as const;
    const split = (text: string, prayers: PrayerContext = context) =>
      splitHourText(prayers, text, origin).map((item) => ('text' in item ? item.text : item.kind));
    const [PLAIN, MARKED] = ['8:1 Primus * versus.', '8:1 Primus * /:‡:/ versus.'];

    it('le psaume la reprend : la marque dans le verset et au bout de l’antienne', () => {
      expect(split('Ante.\nAnt. Primus.\n&psalm(8,1)\n\nAnt. Primus.')).toEqual([
        'Ante.\nAnt. Primus. /:‡:/',
        MARKED,
        'Ant. Primus.',
      ]);
      // Espaces du bord et casse de « Ant. » : admises par DO.
      expect(split(' ant. Primus. \n&psalm(8,1)')).toEqual([' ant. Primus. /:‡:/', MARKED]);
    });

    it.each([
      ['autre début', 'Ant. Secundus.'],
      ['ligne vide entre les deux', 'Ant. Primus.\n'],
      ['ligne qui n’est pas une antienne', 'v. Primus.'],
    ])('%s : aucune marque', (_name, before) => {
      expect(split(`${before}\n&psalm(8,1)`)).toEqual([before.trimEnd(), PLAIN]);
    });

    it('second psaume d’une même antienne : pas de marque', () => {
      expect(split('Ant. Primus.\n&psalm(8,1)\n&psalm(8,1)')).toEqual(['Ant. Primus. /:‡:/', MARKED, PLAIN]);
    });

    it('dans une prière appelée aussi', () => {
      const nested = createPrayerContext({}, [
        ...texts,
        prayer('Cum antiphona', 'Ant. Primus.\n&psalm(8,1)'),
      ]);
      expect(split('$Cum antiphona', nested)).toEqual(['Ant. Primus. /:‡:/', MARKED]);
    });
  });

  describe('textes de sources différentes (`splitHourTexts`)', () => {
    const originOf = (file: string) =>
      ({
        token: null,
        parentheses: 'rubric',
        sources: [
          {
            domain: 'horas',
            file,
            section: 'Ficta',
            variantCondition: '',
            lines: null,
            provenance: 'proper-of-saints',
          },
        ],
      }) as const;
    const [proper, psalter] = [originOf('Sancti/07-07'), originOf('Psalterium/Ficta')];
    const split = (...given: readonly (readonly [string, typeof proper])[]) =>
      splitHourTexts(
        context,
        given.map(([text, origin]) => ({ text, origin })),
      ).map((item) =>
        item.kind === 'text'
          ? [item.text, item.sources[0]?.file]
          : 'text' in item
            ? [item.text]
            : [item.kind],
      );

    it('l’antienne d’un texte passe au psaume que le suivant appelle, et garde sa source', () => {
      expect(split(['Ant. Primus.', proper], ['&psalm(8,1)\n\nVersus.', psalter])).toEqual([
        ['Ant. Primus. /:‡:/', 'Sancti/07-07'],
        ['8:1 Primus * /:‡:/ versus.'],
        ['Versus.', 'Psalterium/Ficta'],
      ]);
    });

    it('un texte qui finit par un saut de ligne laisse une ligne vide : pas de marque, comme DO', () => {
      expect(split(['Ant. Primus.\n', proper], ['&psalm(8,1)', psalter])).toEqual([
        ['Ant. Primus.', 'Sancti/07-07'],
        ['8:1 Primus * versus.'],
      ]);
    });

    it('un morceau par texte, même sans appel entre eux', () => {
      expect(split(['Primus.', proper], ['Secundus.', psalter], ['Tertius.', psalter])).toEqual([
        ['Primus.', 'Sancti/07-07'],
        ['Secundus.\nTertius.', 'Psalterium/Ficta'],
      ]);
    });
  });

  it('les sources du lecteur de l’heure ne bougent pas', () => {
    expect(context.reader.sources).toEqual([]);
  });
});
