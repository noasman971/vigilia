// Lecture des textes pour la composition (lot P13) : variante gardée par `setupstring`, lignes à
// conditions, renvois gardés (relatifs, à substitution, absents), domaine de lecture de la messe
// (`setupstring_layers`), semaine du mois versée par `officestring`, contexte des conditions du jour.
// Textes de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { expandKeptReferences } from '../../src/text/kept-references.ts';
import { computeTempusId, createTextConditionContext } from '../../src/text/text-conditions.ts';
import {
  findTextReadingDomain,
  openOfficeFile,
  readOfficeSection,
  readSection,
  type TextReader,
} from '../../src/text/text-resolution.ts';
import { createDecisionContext, createTestCalendarData, type TestHeader } from '../support/calendar-data.ts';
import { createTestTextLookup } from '../support/mass-texts.ts';

/** Lecteur de la messe au 7 juillet 2026, contexte « tempore » donné. */
function createReader(
  headers: readonly TestHeader[],
  tempore = 'post Pentecosten',
  date = '2026-07-07',
): TextReader {
  return {
    data: createTestCalendarData({ headers }),
    texts: createTestTextLookup(headers),
    domain: 'missa',
    date: parseCivilDate(date),
    conditions: { subjects: { tempore } },
    decisions: createDecisionContext(),
    sources: [],
  };
}

const text = (file: string, section: string, value: string, extra: Partial<TestHeader> = {}): TestHeader => ({
  domain: 'missa',
  file,
  section,
  text: value,
  ...extra,
});

describe('readSection', () => {
  it('section fixe : texte suivi de « \\n », source notée', () => {
    const reader = createReader([text('Sancti/07-07', 'Introitus', 'Textus primus')]);
    expect(readSection(reader, 'Sancti/07-07', 'Introitus')).toBe('Textus primus\n');
    expect(reader.sources).toEqual([
      { domain: 'missa', file: 'Sancti/07-07', section: 'Introitus', variantCondition: '' },
    ]);
    expect(readSection(reader, 'Sancti/07-07', 'Offertorium')).toBeNull();
  });

  it('variantes : la dernière dont la condition est vraie', () => {
    const headers = [
      text('Sancti/07-07', 'Oratio', 'Textus primus'),
      text('Sancti/07-07', 'Oratio', 'Textus paschalis', { condition: 'tempore paschali' }),
    ];
    expect(readSection(createReader(headers), 'Sancti/07-07', 'Oratio')).toBe('Textus primus\n');
    expect(readSection(createReader(headers, 'Paschæ'), 'Sancti/07-07', 'Oratio')).toBe('Textus paschalis\n');
  });

  it('texte dépendant du jour : conditions, renvoi gardé relatif et renvoi absent', () => {
    const headers = [
      text('Sancti/07-07', 'Graduale', '(sed tempore paschali)\nVersus\n@:Alia\n@Sancti/07-99:Nulla', {
        isDayDependent: true,
      }),
      text('Sancti/07-07', 'Alia', 'Textus alius\n'),
    ];
    // « (sed …) » fausse : la ligne qui suit est ôtée ; vraie : elle est gardée.
    expect(readSection(createReader(headers), 'Sancti/07-07', 'Graduale')).toBe(
      'Textus alius\n⟦manquant Sancti/07-99:Nulla⟧\n',
    );
    expect(readSection(createReader(headers, 'Paschæ'), 'Sancti/07-07', 'Graduale')).toBe(
      'Versus\nTextus alius\n⟦manquant Sancti/07-99:Nulla⟧\n',
    );
  });

  it('renvoi à substitution (`:s/…/…/`) et chemin « dossier/../ »', () => {
    const headers = [
      text('Sancti/07-07', 'Lectio', '@Sancti/../Commune/Fictum:Lectio:s/primus/secundus/', {
        isDayDependent: true,
      }),
      text('Commune/Fictum', 'Lectio', 'Textus primus'),
    ];
    expect(readSection(createReader(headers), 'Sancti/07-07', 'Lectio')).toBe('Textus secundus\n');
  });

  it("domaine : un fichier absent de la messe et les communs « C<n> » se lisent dans l'office", () => {
    const reader = createReader([
      { domain: 'horas', file: 'Sancti/07-08', section: 'Oratio', text: 'Textus officii' },
      { domain: 'horas', file: 'Commune/C2', section: 'Oratio', text: 'Textus communis' },
      text('Commune/C2', 'Oratio', 'Textus missae'),
    ]);
    expect(findTextReadingDomain(reader, 'Sancti/07-08')).toBe('horas');
    expect(findTextReadingDomain(reader, 'Commune/C2')).toBe('horas');
    expect(readSection(reader, 'Commune/C2', 'Oratio')).toBe('Textus communis\n');
  });

  it('semaine du mois versée sur un dimanche après la Pentecôte (`officestring`)', () => {
    const headers = [
      text('Tempora/Pent18-0', 'Oratio', 'Textus dominicae'),
      text('Tempora/Pent18-0', 'Lectio', 'Lectio dominicae'),
      text('Tempora/093-0', 'Oratio', 'Textus mensis'),
    ];
    const reader = createReader(headers, 'post Pentecosten', '2026-09-20');
    const office = openOfficeFile(reader, 'Tempora/Pent18-0');
    expect(office.overlay).toMatch(/^Tempora\/09/u);
    expect(readOfficeSection(reader, { ...office, overlay: 'Tempora/093-0' }, 'Oratio')).toBe(
      'Textus mensis\n',
    );
    expect(readOfficeSection(reader, { ...office, overlay: 'Tempora/093-0' }, 'Lectio')).toBe(
      'Lectio dominicae\n',
    );
  });
});

describe("lecture de l'office (phase 5, lot L4)", () => {
  /** Section de l'office. */
  const horas = (file: string, section: string, value: string, isDayDependent = false): TestHeader => ({
    domain: 'horas',
    file,
    section,
    text: value,
    isDayDependent,
  });

  const createHourReader = (headers: readonly TestHeader[], isPaschaltide: boolean): TextReader => ({
    ...createReader(headers),
    domain: 'horas',
    office: { isPaschaltide },
  });

  const commons = [
    horas('Commune/C2', 'Ant Laudes', 'Textus communis'),
    horas('Commune/C2p', 'Ant Laudes', 'Textus paschalis'),
    horas('Commune/C2', 'Versum 1', 'Versus communis'),
    horas('Commune/C2p', 'Versum 1', 'Versus paschalis'),
  ];

  it('commun pascal : un renvoi vers C2 lit C2p au temps pascal, jamais à la messe', () => {
    const headers = [...commons, horas('Sancti/04-07', 'Ant Laudes', '@Commune/C2:Ant Laudes', true)];
    const read = (reader: TextReader) => readSection(reader, 'Sancti/04-07', 'Ant Laudes');
    expect(read(createHourReader(headers, true))).toBe('Textus paschalis\n');
    expect(read(createHourReader(headers, false))).toBe('Textus communis\n');
    expect(read({ ...createHourReader(headers, false), office: undefined })).toBe('Textus communis\n');
  });

  it('commun pascal : verset, hymne, oraison et leçon gardent le commun écrit', () => {
    const headers = [...commons, horas('Sancti/04-07', 'Versum 1', '@Commune/C2:Versum 1', true)];
    expect(readSection(createHourReader(headers, true), 'Sancti/04-07', 'Versum 1')).toBe(
      'Versus communis\n',
    );
  });

  it('commun pascal : le fichier demandé (le plus externe) décide, pas celui où le renvoi est écrit', () => {
    // C4 renvoie à C2 ; lu par un saint qui renvoie à C4, ou par C2a, commun des martyrs lui-même.
    const headers = [
      ...commons,
      horas('Commune/C4', 'Ant Laudes', '@Commune/C2:Ant Laudes', true),
      horas('Sancti/04-07', 'Ant Laudes', '@Commune/C4:Ant Laudes', true),
      horas('Commune/C2a', 'Ant Laudes', '@Commune/C4:Ant Laudes', true),
      horas('Commune/C10', 'Ant Laudes', '@Commune/C4:Ant Laudes', true),
    ];
    const read = (file: string) => readSection(createHourReader(headers, true), file, 'Ant Laudes');
    expect(read('Commune/C4')).toBe('Textus paschalis\n');
    expect(read('Sancti/04-07')).toBe('Textus paschalis\n');
    expect(read('Commune/C2a')).toBe('Textus communis\n');
    // « C10 » répond au motif de DO (`C[123]`), comme un commun des apôtres ou des martyrs.
    expect(read('Commune/C10')).toBe('Textus communis\n');
  });

  it('un commun déjà pascal, ou suivi d’un chiffre, ne change pas', () => {
    const headers = [
      ...commons,
      horas('Commune/C10', 'Ant Laudes', 'Textus Mariae'),
      horas('Sancti/04-07', 'Ant Laudes', '@Commune/C2p:Ant Laudes\n@Commune/C10:Ant Laudes', true),
    ];
    expect(readSection(createHourReader(headers, true), 'Sancti/04-07', 'Ant Laudes')).toBe(
      'Textus paschalis\nTextus Mariae\n',
    );
  });

  it('[Commemoratio…] : renvois laissés à getrefs, sauf à la messe ou dans une section qui les cite', () => {
    const headers = [
      horas('Sancti/04-07', 'Commemoratio 2', '!Titulus\n@Sancti/04-08:Oratio', true),
      horas('Sancti/04-07', 'Lectio9', '@Sancti/04-07:Commemoratio 2', true),
      horas('Sancti/04-08', 'Oratio', 'Textus alius'),
    ];
    const reader = createHourReader(headers, false);
    expect(readSection(reader, 'Sancti/04-07', 'Commemoratio 2')).toBe('!Titulus\n@Sancti/04-08:Oratio\n');
    expect(readSection(reader, 'Sancti/04-07', 'Lectio9')).toBe('!Titulus\nTextus alius\n');
    expect(readSection({ ...reader, office: undefined }, 'Sancti/04-07', 'Commemoratio 2')).toBe(
      '!Titulus\nTextus alius\n',
    );
  });

  it('[Evangelium…] : renvois laissés, sauf vers un commun', () => {
    const headers = [
      horas('Sancti/04-07', 'Evangelium', '@Sancti/04-08:Evangelium', true),
      horas('Sancti/04-09', 'Evangelium', '@Commune/C4:Evangelium', true),
      horas('Commune/C4', 'Evangelium', 'Textus communis'),
    ];
    const reader = createHourReader(headers, false);
    expect(readSection(reader, 'Sancti/04-07', 'Evangelium')).toBe('@Sancti/04-08:Evangelium\n');
    expect(readSection(reader, 'Sancti/04-09', 'Evangelium')).toBe('Textus communis\n');
  });

  it("semaine du mois donnée : l'office du lendemain lit celle du lendemain", () => {
    const reader = createHourReader([horas('Tempora/Pent18-0', 'Oratio', 'Textus')], false);
    expect(openOfficeFile(reader, 'Tempora/Pent18-0', '101-0').overlay).toBe('Tempora/101-0');
    expect(openOfficeFile(reader, 'Tempora/Pent18-0', null).overlay).toBeNull();
    expect(openOfficeFile(reader, 'Sancti/04-07', '101-0').overlay).toBeNull();
  });
});

describe('expandKeptReferences', () => {
  it('avale les lignes blanches qui précèdent un renvoi, comme `$InclusionRegex`', () => {
    const read = () => 'Inclusus\n';
    expect(expandKeptReferences('A\n\n@:X\nB\n', { file: 'F', section: 'S' }, read)).toBe('A\nInclusus\nB\n');
  });
});

describe('contexte des conditions des textes', () => {
  it.each([
    ['Adv1', '2026-11-30', 1, 'Adventus'],
    ['Quad1', '2026-02-23', 1, 'Quadragesimæ'],
    ['Quad5', '2026-03-23', 1, 'Passionis'],
    ['Pasc0', '2026-04-07', 2, 'Octava Paschæ'],
    ['Pasc2', '2026-04-20', 1, 'post Octavam Paschæ'],
    ['Pent05', '2026-07-07', 2, 'post Pentecosten'],
  ] as const)('%s, %s : tempore « %s »', (week, date, dayOfWeek, expected) => {
    expect(computeTempusId(week, parseCivilDate(date), dayOfWeek)).toBe(expected);
  });

  it('sujets de la messe : missa, feria, officio, ad missam', () => {
    const context = createTextConditionContext({
      date: parseCivilDate('2026-07-07'),
      dayOfWeek: 2,
      week: 'Pent05',
      massNumber: 2,
      winnerFile: 'Sancti/07-07',
      winnerTitle: 'S. Ficti',
      winnerRule: '',
      retainedCommemoration: null,
      commune: null,
    });
    expect(context.subjects).toMatchObject({ missa: '2', feria: '3', officio: 'S. Ficti', ad: 'missam' });
  });
});
