// « Allelúja » ajouté ou ôté (lot L5), sans base. Textes de remplissage autour du mot.
import { describe, expect, it } from 'vitest';
import {
  addAlleluiaToShortResponsory,
  addAlleluiaToVersicle,
  buildAlleluiaAntiphon,
  ensureDoubleAlleluia,
  ensureSingleAlleluia,
  removeAlleluias,
  removeAntiphonAlleluias,
  resolveInlineAlleluias,
} from '../../../src/office/prayers/alleluia.ts';
import { isAlleluiaAdded, type PrayerContext } from '../../../src/office/prayers/prayer-context.ts';
import { finishShortResponsory, settleAlleluias } from '../../../src/office/prayers/seasonal-alleluia.ts';
import { addPaschalAlleluia } from '../../../src/office/texts/alleluia-endings.ts';
import { createDecisionContext } from '../../support/calendar-data.ts';
import { createPrayerContext, listNotedRules, TEST_PRAYERS } from '../../support/office-prayers.ts';

const WORD = 'Allelúja';

/** Antienne ou verset tel qu'il se dit ce jour-là (`completeAntiphon`, `completeVersicle`). */
const complete = ({ reader, office }: PrayerContext, text: string, kind: 'antiphon' | 'versicle') =>
  addPaschalAlleluia(reader, isAlleluiaAdded(office), { text, sources: [] }, kind).text;
const completeAntiphon = (context: PrayerContext, text: string) => complete(context, text, 'antiphon');
const completeVersicle = (context: PrayerContext, text: string) => complete(context, text, 'versicle');

describe('un seul « Allelúja »', () => {
  it.each([
    ['Antiphona * ficta.', 'Antiphona * ficta, allelúja.'],
    ['Antiphona ficta', 'Antiphona ficta, allelúja.'],
    ['Quid est?', 'Quid est, allelúja.'],
    ['Antiphona ficta, allelúja.', 'Antiphona ficta, allelúja.'],
    ['Antiphona ficta. Alleluia', 'Antiphona ficta. Alleluia'],
    ['Antiphona ficta. (Allelúja.)', 'Antiphona ficta. (Allelúja.)'],
    ['Allelúja ficta.', 'Allelúja ficta, allelúja.'],
    ['', ''],
    // Marque d'une cible absente : gardée entière.
    ['⟦manquant Ficta:Ant 1⟧', '⟦manquant Ficta:Ant 1⟧'],
  ])('« %s »', (text, expected) => {
    expect(ensureSingleAlleluia(text, WORD)).toBe(expected);
  });
});

describe('deux « Allelúja » du répons bref', () => {
  it.each([
    ['R.br. Primum fictum: * Alterum fictum.', 'R.br. Primum fictum: alterum fictum, * Allelúja, allelúja.'],
    ['R. Sine asterisco.', 'R. Sine asterisco, * Allelúja, allelúja.'],
    ['R. Jam paratum, * Allelúja, allelúja.', 'R. Jam paratum, * Allelúja, allelúja.'],
  ])('« %s »', (text, expected) => {
    expect(ensureDoubleAlleluia(text, WORD)).toBe(expected);
  });
});

describe('verset, répons bref, antienne', () => {
  it('verset et réponse, chacun le sien', () => {
    expect(addAlleluiaToVersicle('V. Versus fictus.\nR. Responsum fictum.', WORD)).toBe(
      'V. Versus fictus, allelúja.\nR. Responsum fictum, allelúja.',
    );
    expect(addAlleluiaToVersicle('V. Versus fictus, allelúja.\nR. Responsum fictum.', WORD)).toBe(
      'V. Versus fictus, allelúja.\nR. Responsum fictum, allelúja.',
    );
    // Un verset sans réponse finit par un saut de ligne, comme chez DO, qui les réunit toujours ainsi.
    expect(addAlleluiaToVersicle('V. Versus solus.', WORD)).toBe('V. Versus solus, allelúja.\n');
  });

  it('répons bref entier : deux au répons et à la réponse du verset, un seul au verset suivant', () => {
    const lines = [
      'R.br. Primum fictum: * Alterum fictum.',
      'R. Primum fictum: * Alterum fictum.',
      'V. Versus fictus.',
      'R. Alterum fictum.',
      '&Gloria1',
      'R. Primum fictum: * Alterum fictum.',
      '_',
      'V. Alius versus.',
      'R. Aliud responsum.',
    ];
    const paschal = 'Primum fictum: alterum fictum, * Allelúja, allelúja.';
    expect(addAlleluiaToShortResponsory(lines, WORD)).toEqual([
      `R.br. ${paschal}`,
      `R. ${paschal}`,
      'V. Versus fictus.',
      'R. Allelúja, allelúja.',
      '&Gloria1',
      `R. ${paschal}`,
      '_',
      'V. Alius versus, allelúja.',
      'R. Aliud responsum, allelúja.',
    ]);
  });

  it('antienne « Allelúja » du temps pascal', () => {
    expect(buildAlleluiaAntiphon(WORD)).toBe('Allelúja, * allelúja, allelúja.');
  });
});

describe('« Allelúja » ôté', () => {
  it('avec la ponctuation qui le précède', () => {
    expect(removeAlleluias('Antiphona ficta, allelúja, allelúja.')).toBe('Antiphona ficta.');
    expect(removeAlleluias('Antiphona ficta. Alleluia.')).toBe('Antiphona ficta.');
    expect(removeAlleluias('Antiphona ficta.')).toBe('Antiphona ficta.');
  });

  it('des antiennes seules : lignes « Ant. … »', () => {
    expect(
      removeAntiphonAlleluias(
        'R. Responsum, allelúja.\n\nAnt. Prima, allelúja.\nAnt. Altera, allelúja.\nV. Allelúja.',
      ),
    ).toBe('R. Responsum, allelúja.\n\nAnt. Prima.\nAnt. Altera.\nV. Allelúja.');
  });

  it('entre parenthèses : dit au temps pascal, ôté sinon', () => {
    const text = 'Antiphona ficta. (Allelúja.)';
    expect(resolveInlineAlleluias(text, true)).toBe('Antiphona ficta.  Allelúja. ');
    expect(resolveInlineAlleluias(text, false)).toBe('Antiphona ficta. ');
    expect(resolveInlineAlleluias('Aliud (fictum).', false)).toBe('Aliud (fictum).');
  });
});

describe('selon le jour, règle notée', () => {
  const PASCHAL = createPrayerContext({ week: 'Pasc2' });

  it('temps pascal : antienne, verset, répons bref', () => {
    expect(completeAntiphon(PASCHAL, 'Antiphona ficta.')).toBe('Antiphona ficta, allelúja.');
    expect(listNotedRules(PASCHAL)).toEqual(['psalmody.paschal-antiphon-alleluia']);
    expect(completeVersicle(PASCHAL, 'V. Versus.\nR. Responsum.')).toBe(
      'V. Versus, allelúja.\nR. Responsum, allelúja.',
    );
    expect(finishShortResponsory(PASCHAL, ['R.br. Primum: * Alterum.', '&Gloria'])).toEqual([
      'R.br. Primum: alterum, * Allelúja, allelúja.',
      '&Gloria1',
    ]);
    expect(listNotedRules(PASCHAL)).toEqual([
      'psalmody.paschal-antiphon-alleluia',
      'psalmody.paschal-verse-alleluia',
    ]);
  });

  it('un texte qui ne change pas ne note rien', () => {
    const paschal = createPrayerContext({ week: 'Pasc2' });
    expect(completeAntiphon(paschal, 'Antiphona, allelúja.')).toBe('Antiphona, allelúja.');
    expect(completeVersicle(paschal, '')).toBe('');
    const ordinary = createPrayerContext();
    expect(completeAntiphon(ordinary, 'Antiphona.')).toBe('Antiphona.');
    expect(completeVersicle(ordinary, 'V. Versus.')).toBe('V. Versus.');
    expect(finishShortResponsory(ordinary, ['R.br. Primum.', '&Gloria', '&Gloria1'])).toEqual([
      'R.br. Primum.',
      '&Gloria1',
      '&Gloria1',
    ]);
    expect(settleAlleluias(ordinary, 'Antiphona, allelúja. (Allelúja.)')).toBe('Antiphona, allelúja. ');
    expect([...listNotedRules(paschal), ...listNotedRules(ordinary)]).toEqual([]);
  });

  it('de la Septuagésime au samedi de la Passion : tout est ôté', () => {
    const lent = createPrayerContext({ week: 'Quad2' });
    expect(settleAlleluias(lent, 'Ant. Antiphona, allelúja.\nR. Responsum, allelúja.')).toBe(
      'Ant. Antiphona.\nR. Responsum.',
    );
    expect(listNotedRules(lent)).toEqual(['psalmody.alleluia-omitted']);
    expect(settleAlleluias(PASCHAL, 'Antiphona. (Allelúja.)')).toBe('Antiphona.  Allelúja. ');
  });

  // Une question du registre (`holyWeekAntiphonAlleluia`) : DO n'ôte rien, CR n. 195 l'ôte des antiennes.
  it('Semaine sainte, réglage courant : ôté des antiennes seules ; Samedi saint : rien', () => {
    const createCurrentContext = (dayOfWeek: 1 | 6) =>
      createPrayerContext(
        { week: 'Quad6', dayOfWeek },
        TEST_PRAYERS,
        false,
        createDecisionContext('current'),
      );
    const text = 'Ant. Antiphona, allelúja.\nR. Responsum, allelúja.';
    const holyWeek = createCurrentContext(1);
    expect(settleAlleluias(holyWeek, 'R. Responsum, allelúja.')).toBe('R. Responsum, allelúja.');
    expect(listNotedRules(holyWeek)).toEqual([]);
    expect(settleAlleluias(holyWeek, text)).toBe('Ant. Antiphona.\nR. Responsum, allelúja.');
    expect(listNotedRules(holyWeek)).toEqual(['psalmody.holy-week-alleluia-omitted']);
    const holySaturday = createCurrentContext(6);
    expect(settleAlleluias(holySaturday, text)).toBe(text);
  });

  it('mot absent de la base : rien n’est ajouté', () => {
    const empty = createPrayerContext({ week: 'Pasc2' }, []);
    expect(completeAntiphon(empty, 'Antiphona.')).toBe('Antiphona.');
  });
});
