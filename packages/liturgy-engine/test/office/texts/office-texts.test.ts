// Fichiers qu'une heure garde ouverts, alléluia du temps pascal et nom du saint (phase 5, lot L4). Textes de
// remplissage, sauf le mot « allelúja » et les mots latins qui aiguillent le choix du nom.
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { listRecordedSteps } from '../../../src/explanation/explanation-step.ts';
import {
  completeAntiphon,
  completeVersicle,
  requiresAlleluia,
} from '../../../src/office/texts/alleluia-endings.ts';
import { insertOfficeName } from '../../../src/office/texts/office-name.ts';
import {
  describeTextProvenance,
  readCommuneText,
  readFileText,
  readOfficeText,
} from '../../../src/office/texts/office-texts.ts';
import { createTestOfficeTexts, officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

describe('createOfficeTexts', () => {
  const headers = [
    ...officeSections('Tempora/Pent18-6', { Oratio: 'Textus sabbati' }),
    ...officeSections('Tempora/Pent19-0', { Oratio: 'Textus dominicae', 'Ant 1': 'Textus communis' }),
    ...officeSections('Tempora/094-6', { 'Ant 1': 'Textus septembris' }),
    ...officeSections('Tempora/101-0', { 'Ant 1': 'Textus octobris' }),
    ...officeSections('Commune/C2', { Oratio: 'Textus communis' }),
  ];
  const saturday = { date: parseCivilDate('2026-10-03'), dayOfWeek: 6, hour: 'vespers' } as const;

  it("premières Vêpres d'un dimanche : semaine du mois du lendemain pour l'office, jamais pour l'Écriture", () => {
    const day = {
      ...saturday,
      side: 1,
      file: 'Tempora/Pent19-0',
      scriptureFile: 'Tempora/Pent19-0',
    } as const;
    const texts = createTestOfficeTexts(headers, day);
    expect(texts.winner.overlay).toBe('Tempora/101-0');
    expect(readOfficeText(texts, texts.winner, 'Ant 1')?.text).toBe('Textus octobris\n');
    expect(texts.scripture?.overlay).toBe('Tempora/094-6');
    expect(createTestOfficeTexts(headers, { ...day, side: 3 }).winner.overlay).toBe('Tempora/094-6');
    // Lu comme un simple fichier (`setupstring`) : jamais de semaine du mois.
    expect(readFileText(texts, 'Tempora/Pent19-0', 'Ant 1')?.text).toBe('Textus communis\n');
  });

  it("office commémoré : son propre côté dit s'il est du lendemain", () => {
    const commemorated = { file: 'Tempora/Pent19-0', side: 1 } as const;
    const texts = createTestOfficeTexts(headers, { ...saturday, side: 3, commemorated });
    expect(texts.retained?.overlay).toBe('Tempora/101-0');
    const own = createTestOfficeTexts(headers, { ...saturday, commemorated: { ...commemorated, side: 3 } });
    expect(own.retained?.overlay).toBe('Tempora/094-6');
  });

  it("commun d'un office du lendemain : la semaine du mois du jour civil", () => {
    const commune = { type: 'ex', file: 'Tempora/Pent19-0' };
    expect(createTestOfficeTexts(headers, { ...saturday, side: 1, commune }).commune?.overlay).toBe(
      'Tempora/094-6',
    );
  });

  it("commun pascal des renvois : d'après la semaine de l'office", () => {
    const files = [
      ...officeSections('Commune/C2', { 'Ant Laudes': 'Textus communis' }),
      ...officeSections('Commune/C2p', { 'Ant Laudes': 'Textus paschalis' }),
      ...officeSections(TEST_OFFICE_FILE, { 'Ant Laudes': '@Commune/C2:Ant Laudes' }),
    ];
    const read = (week: string) => {
      const texts = createTestOfficeTexts(files, { week });
      return readOfficeText(texts, texts.winner, 'Ant Laudes');
    };
    expect(read('Pasc2')?.text).toBe('Textus paschalis\n');
    expect(read('Pasc2')?.sources).toMatchObject([{ file: TEST_OFFICE_FILE }, { file: 'Commune/C2p' }]);
    expect(read('Pent06')?.text).toBe('Textus communis\n');
  });

  it("conditions de l'heure : « die » d'après l'office", () => {
    const files = officeSections('Tempora/Quad6-4', { Oratio: 'Textus\n(sed die in Cœna Domini)\nAlius' });
    const texts = createTestOfficeTexts(files, { file: 'Tempora/Quad6-4', week: 'Quad6' });
    expect(readOfficeText(texts, texts.winner, 'Oratio')?.text).toBe('Alius\n');
    expect(readFileText(createTestOfficeTexts(files), 'Tempora/Quad6-4', 'Oratio')?.text).toBe('Textus\n');
  });

  it("domaine : l'office, même si la messe a le même fichier", () => {
    const mass = officeSections(TEST_OFFICE_FILE, { Oratio: 'Textus missae' }).map((header) => ({
      ...header,
      domain: 'missa' as const,
    }));
    const own = officeSections(TEST_OFFICE_FILE, { Oratio: 'Textus officii' });
    const texts = createTestOfficeTexts([...mass, ...own]);
    expect(readOfficeText(texts, texts.winner, 'Oratio')?.text).toBe('Textus officii\n');
  });

  it('sans commun, mémoire ni Écriture : rien d’ouvert, et rien de lu', () => {
    const texts = createTestOfficeTexts([]);
    expect([texts.commune, texts.retained, texts.scripture]).toEqual([null, null, null]);
    expect(readOfficeText(texts, texts.commune, 'Oratio')).toBeNull();
  });

  it('source : fichier, section et provenance ; section dont les conditions ôtent tout : texte vide', () => {
    const own = officeSections(TEST_OFFICE_FILE, { Oratio: '(ad Vespera)\nTextus', Name: 'Textus' });
    const texts = createTestOfficeTexts([...own, ...headers], {
      commune: { type: 'ex', file: 'Commune/C2' },
    });
    expect(readOfficeText(texts, texts.winner, 'Oratio')?.text).toBe('');
    expect(readCommuneText(texts, 'Oratio')).toEqual({
      text: 'Textus communis\n',
      sources: [
        {
          domain: 'horas',
          file: 'Commune/C2',
          section: 'Oratio',
          variantCondition: '',
          lines: null,
          provenance: 'common',
        },
      ],
    });
    expect(texts.reader.sources).toEqual([]);
  });

  it.each([
    ['Tempora/Pent19-0', 'proper-of-time'],
    ['Sancti/07-07', 'proper-of-saints'],
    ['Commune/C2p', 'common'],
    ['Psalterium/Special/Major Special', 'psalter'],
    ['Psalterium/Common/Prayers', 'ordinary'],
    ['Ordinarium/Laudes', 'ordinary'],
  ])('provenance de %s : %s', (file, provenance) => {
    expect(describeTextProvenance(file)).toBe(provenance);
  });
});

describe('readCommuneText : septième répons des martyrs au temps pascal', () => {
  const responsories = { Responsory7: 'R. Primum\nVersus', Responsory7c: 'R. Alterum\nVersus' };
  const read = (first: string | null, sections: Readonly<Record<string, string>> = responsories) => {
    const headers = [
      ...officeSections('Commune/C2p', sections),
      ...officeSections('Tempora/Pasc2-2', first === null ? {} : { Responsory1: first }),
    ];
    const day = { commune: { type: 'ex', file: 'Commune/C2p' }, scriptureFile: 'Tempora/Pasc2-2' };
    return readCommuneText(createTestOfficeTexts(headers, day), 'Responsory7')?.text;
  };

  it("[Responsory7c] seulement si l'Écriture courante dit déjà le même premier répons", () => {
    expect(read('R. primum\nAlius')).toBe('R. Alterum\nVersus\n');
    expect(read('R. Aliud\nAlius')).toBe('R. Primum\nVersus\n');
    expect(read(null)).toBe('R. Primum\nVersus\n');
    expect(read('R. Primum', { Responsory7: 'R. Primum' })).toBe('R. Primum\n');
  });
});

describe('alléluia du temps pascal', () => {
  const prayers = officeSections('Psalterium/Common/Prayers', { Alleluia: 'v. Allelúja. Psalmus' });
  const at = (week: string, extra: Parameters<typeof createTestOfficeTexts>[1] = {}) =>
    createTestOfficeTexts(prayers, { week, ...extra });
  const text = (value: string) => ({ text: value, sources: [] });

  it.each([
    ['Pasc0', {}, true],
    ['Pasc7', {}, true],
    ['Pent01', {}, false],
    ['Pasc2', { votive: 'C12' }, false],
  ] as const)('demandé sous %s, %o : %s', (week, extra, expected) => {
    expect(requiresAlleluia(at(week, extra))).toBe(expected);
  });

  it.each([
    ['Textus primus.\n', 'Textus primus, allelúja.'],
    ['Textus primus\n', 'Textus primus, allelúja.'],
    ['Textus primus, allelúja.\n', 'Textus primus, allelúja.\n'],
    ['Textus primus. Alleluia\n', 'Textus primus. Alleluia\n'],
    ['Textus primus (allelúja.)\n', 'Textus primus (allelúja.)\n'],
    ['', ''],
  ])('antienne %j → %j', (antiphon, expected) => {
    expect(completeAntiphon(at('Pasc2'), text(antiphon)).text).toBe(expected);
    expect(completeAntiphon(at('Pent01'), text(antiphon)).text).toBe(antiphon);
  });

  it('verset et réponse : chacun le sien, sur sa ligne', () => {
    const complete = (value: string) => completeVersicle(at('Pasc2'), text(value)).text;
    expect(complete('V. Textus primus.\nR. Textus alter.\n')).toBe(
      'V. Textus primus, allelúja.\nR. Textus alter, allelúja.',
    );
    expect(complete('V. Textus primus, allelúja.\nR. Textus alter.\n')).toBe(
      'V. Textus primus, allelúja.\nR. Textus alter, allelúja.',
    );
  });

  it('verset sans réponse : rien n’est inventé', () => {
    expect(completeVersicle(at('Pasc2'), text('V. Textus primus.\n')).text).toBe(
      'V. Textus primus, allelúja.\n',
    );
  });

  it('marque d’une cible absente : gardée entière, sans alléluia ni source', () => {
    const mark = '⟦manquant Sancti/07-99:Ant 2⟧';
    const antiphon = text(`${mark}\n`);
    expect(completeAntiphon(at('Pasc2'), antiphon)).toEqual(antiphon);
    expect(completeVersicle(at('Pasc2'), antiphon)).toEqual(antiphon);
    expect(completeVersicle(at('Pasc2'), text(`V. Textus.\n${mark}\n`)).text).toBe(`V. Textus.\n${mark}\n`);
    expect(completeVersicle(at('Pasc2'), text(`${mark}\nR. Textus.\n`)).text).toBe(
      `${mark}\nR. Textus, allelúja.`,
    );
    // Une marque au milieu du texte ne change pas sa fin.
    expect(completeAntiphon(at('Pasc2'), text(`${mark}\nTextus.\n`)).text).toBe(`${mark}\nTextus, allelúja.`);
  });

  it('réponse écrite « R/. » ; les sources du texte passent avant celle du mot', () => {
    expect(completeVersicle(at('Pasc2'), text('V/. Textus.\nR/. Alius.\n')).text).toBe(
      'V/. Textus, allelúja.\nR/. Alius, allelúja.',
    );
    const own = createTestOfficeTexts(
      [...prayers, ...officeSections(TEST_OFFICE_FILE, { 'Ant 2': 'Textus.' })],
      { week: 'Pasc2' },
    );
    const found = readOfficeText(own, own.winner, 'Ant 2')!;
    expect(completeAntiphon(own, found).sources).toMatchObject([
      { file: TEST_OFFICE_FILE, section: 'Ant 2' },
      { file: 'Psalterium/Common/Prayers', section: 'Alleluia' },
    ]);
  });

  it('le mot vient de la base, et sa source est notée ; absent, rien n’est ajouté', () => {
    const completed = completeAntiphon(at('Pasc2'), text('Textus.\n'));
    expect(completed.sources).toMatchObject([{ file: 'Psalterium/Common/Prayers', section: 'Alleluia' }]);
    expect(completeAntiphon(at('Pasc2'), text('Allelúja.\n')).sources).toEqual([]);
    expect(completeAntiphon(createTestOfficeTexts([], { week: 'Pasc2' }), text('Textus.\n')).text).toBe(
      'Textus.\n',
    );
  });

  it('règle notée une fois par heure, seulement quand un mot est ajouté', () => {
    const texts = at('Pasc2');
    const listRules = () => listRecordedSteps(texts.reader.decisions.recorder).map(({ ruleId }) => ruleId);
    completeAntiphon(texts, text('Allelúja.\n'));
    expect(listRules()).toEqual([]);
    completeAntiphon(texts, text('Textus.\n'));
    completeAntiphon(texts, text('Alius.\n'));
    completeVersicle(texts, text('V. Textus.\nR. Alius.\n'));
    expect(listRules()).toEqual(['psalmody.paschal-antiphon-alleluia', 'psalmody.paschal-verse-alleluia']);
  });
});

describe('insertOfficeName (replaceNdot)', () => {
  const NAME = 'Oratio=Fictum\nAnt=Ficte\nInvit=Ficti';
  const withName = (name: string) => createTestOfficeTexts(officeSections(TEST_OFFICE_FILE, { Name: name }));
  const bare = (text: string) => ({ text, sources: [] });
  const insert = (texts: ReturnType<typeof withName>, text: string) =>
    insertOfficeName(texts, bare(text)).text;

  it.each([
    ['Textus N. alius', 'Textus Fictum alius'],
    ['O Doctor optime, N., textus', 'O Doctor optime, Ficte, textus'],
    ['O textus N. alius', 'O textus Ficte alius'],
    ['L textus N..', 'L textus Ficti.'],
    ['Textus N. et N. alius', 'Textus Fictum alius'],
    ['Textus N. et N. alius N. et N.', 'Textus Fictum alius Fictum et Fictum'],
    ['Ó textus N. alius', 'Ó textus Ficte alius'],
    ['Textus. O Doctor optime, N.', 'Textus. O Doctor optime, Ficte'],
    ['L textus N. alius', 'L textus Fictum alius'],
    ['Textus sine nomine', 'Textus sine nomine'],
  ])('%j → %j', (text, expected) => {
    expect(insert(withName(NAME), text)).toBe(expected);
  });

  it('[Name] sans étiquette : sa première ligne ; aucun nom : « N. » reste', () => {
    expect(insert(withName('Fictum\nAlium'), 'Textus N. alius')).toBe('Textus Fictum alius');
    expect(insert(createTestOfficeTexts([]), 'Textus N. alius')).toBe('Textus N. alius');
    expect(insert(withName('Ant=Ficte'), 'Textus N. alius')).toBe('Textus Ficte alius');
    expect(insert(withName('Oratio=Fictum'), 'O textus N.')).toBe('O textus Fictum');
    expect(insert(withName('Oratio=Fictum'), 'L textus N..')).toBe('L textus Fictum.');
    expect(insert(withName('Fictum\r\nAlium'), 'Textus N. alius')).toBe('Textus Fictum alius');
  });

  it("nom donné, puis celui de l'office, puis celui de l'office commémoré", () => {
    const commemorated = { file: 'Sancti/07-08', side: 2 } as const;
    const retained = officeSections('Sancti/07-08', { Name: 'Alium' });
    const own = officeSections(TEST_OFFICE_FILE, { Name: 'Fictum' });
    const both = createTestOfficeTexts([...retained, ...own], { commemorated });
    expect(insertOfficeName(both, bare('Textus N.'), bare('Tertium')).text).toBe('Textus Tertium');
    expect(insert(both, 'Textus N.')).toBe('Textus Fictum');
    expect(insert(createTestOfficeTexts(retained, { commemorated }), 'Textus N.')).toBe('Textus Alium');
  });

  it('source du nom : après celles du texte, et seulement si le nom a servi', () => {
    const texts = createTestOfficeTexts([
      ...officeSections(TEST_OFFICE_FILE, { Name: 'Fictum' }),
      ...officeSections('Commune/C4', { Oratio: 'Textus N.', 'Ant 2': 'Textus' }),
    ]);
    const list = (section: string) =>
      insertOfficeName(texts, readFileText(texts, 'Commune/C4', section)!).sources.map(
        ({ file, section: read, provenance }) => [file, read, provenance],
      );
    expect(list('Oratio')).toEqual([
      ['Commune/C4', 'Oratio', 'common'],
      [TEST_OFFICE_FILE, 'Name', 'proper-of-saints'],
    ]);
    expect(list('Ant 2')).toEqual([['Commune/C4', 'Ant 2', 'common']]);
    const found = { text: 'Textus N.', sources: [] };
    expect(insertOfficeName(withName('Oratio='), found)).toEqual(found);
  });
});
