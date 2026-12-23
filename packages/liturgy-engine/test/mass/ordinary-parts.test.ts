// Parties, paragraphes et morceaux de l'ordinaire : ordre, titres, coupures, natures, sources, lignes
// jointes, appels imbriqués, textes absents, parties ajoutées. Ordo et textes de remplissage.
import { describe, expect, it } from 'vitest';
import { MASS_PART_KEYS } from '../../src/mass/ordinary/ordinary-types.ts';
import {
  composeTestOrdinary,
  findOrdoLine,
  listOmissions,
  listPieces,
  listPieceTexts,
  ORDINARY_HEADERS,
  readPart,
  type TestMassDay,
  type TestOrdinary,
} from '../support/mass-ordinary.ts';
import { missaSections } from '../support/mass-texts.ts';

const FULL_RULE = 'Gloria\nCredo';
/** Messe du soir du Jeudi saint : forme solennelle, temps de la Passion. */
const HOLY_THURSDAY: TestMassDay = {
  date: '2026-04-02',
  file: 'Tempora/Quad6-4',
  rank: 'Feria Quinta;;Feria privilegiata;;7',
};
const PASSION_TUESDAY: TestMassDay = {
  date: '2026-03-24',
  file: 'Tempora/Quad5-2',
  rank: 'Feria tertia;;Feria major;;3.9',
};
const REQUIEM: TestMassDay = { rank: 'Defunctorum ficta;;Duplex;;3', rule: 'Defunctorum' };

const listKeys = ({ ordinary }: TestOrdinary) => ordinary.parts.map((part) => part.key);
const ordoSource = (first: string, last = first) => ({
  domain: 'missa',
  file: 'Ordo/Ordo',
  section: '__preamble',
  variantCondition: '',
  lines: [findOrdoLine(first), findOrdoLine(last)],
});

/** Ordo de remplissage, un passage remplacé. */
const withOrdo = (from: string, to: string) =>
  ORDINARY_HEADERS.map((header) =>
    header.file === 'Ordo/Ordo' ? { ...header, text: header.text.replace(from, () => to) } : header,
  );

/** Textes communs, une section remplacée (`null` : ôtée). */
const withCommon = (file: string, section: string, text: string | null) =>
  ORDINARY_HEADERS.flatMap((header) => {
    if (header.file !== file || header.section !== section) return [header];
    return text === null ? [] : [{ ...header, text }];
  });

describe('parties', () => {
  it('messe basse : ordre et titres de l’Ordo ; ni aspersion ni encensement', () => {
    const composed = composeTestOrdinary({ rule: FULL_RULE });
    expect(composed.ordinary.parts.map(({ key, title }) => [key, title])).toEqual([
      ['foot-of-the-altar', 'Incipit'],
      ['introit', 'Introitus'],
      ['kyrie', 'Kyrie'],
      ['gloria', 'Gloria'],
      ['collect', 'Oratio'],
      ['epistle', 'Lectio'],
      ['gradual', 'Graduale'],
      ['gospel', 'Evangelium'],
      ['creed', 'Credo'],
      ['offertory', 'Offertorium'],
      ['secret', 'Secreta'],
      ['preface', 'Præfatio'],
      ['canon', 'Canon'],
      ['communion-preparation', 'Preparatio Communionis'],
      ['communion', 'Communio'],
      ['postcommunion', 'Postcommunio'],
      ['conclusion', 'Conclusio'],
      ['last-gospel', null],
      ['leonine-prayers', 'Orationes Leonis XIII'],
    ]);
    expect(composed.ordinary).toMatchObject({
      massNumber: 1,
      file: 'Sancti/07-07',
      isFullText: false,
      date: { year: 2026, month: 7, day: 7 },
    });
  });

  it('messe solennelle, parties ajoutées : toutes les clés, dans l’ordre de MASS_PART_KEYS', () => {
    const composed = composeTestOrdinary({
      ...HOLY_THURSDAY,
      rule: 'Gloria\nPrelude\nPost Missam',
      sections: { Prelude: 'Textus ante', 'Post Missam': 'Textus post' },
    });
    expect(listKeys(composed)).toEqual([...MASS_PART_KEYS]);
  });

  it('second « # Incensatio » : un paragraphe titré de l’offertoire', () => {
    const { blocks } = readPart(composeTestOrdinary(HOLY_THURSDAY), 'offertory');
    expect(blocks.map((block) => block.title)).toEqual([null, null, 'Incensatio', null, null]);
    expect(blocks[2]!.items).toMatchObject([{ kind: 'text', text: 'v. Fumus offertorii' }]);
  });

  it('« omit Graduale » : les deux formes de l’Évangile dans une seule partie', () => {
    const composed = composeTestOrdinary({ rule: 'omit Graduale' });
    expect(listKeys(composed).filter((key) => key === 'gospel')).toHaveLength(1);
    expect(listPieceTexts(composed, 'gospel')).toEqual([
      'D. Forma sollemnis',
      'v. Evangelium fictum',
      'R. Gloria ficta',
      'R. Laus ficta',
      '!Post formam sollemnem',
      'v. Forma lecta',
      'v. Evangelium fictum',
      'R. Gloria ficta',
      'R. Laus ficta',
    ]);
  });

  it('parties omises : la raison, aucun paragraphe, le titre gardé', () => {
    const composed = composeTestOrdinary({ rule: 'omit Incipit\nno Gloria\nno Ultima Evangelium' });
    const omitted = composed.ordinary.parts.filter((part) => part.omission !== null);
    expect(omitted).toEqual([
      {
        key: 'foot-of-the-altar',
        title: 'Incipit',
        nature: 'ordinary',
        blocks: [],
        omission: { kind: 'omission', item: 'part', reason: 'rule', codeNumbers: ['424'] },
      },
      ...(['gloria', 'creed', 'last-gospel'] as const).map((key) => ({
        key,
        title: { gloria: 'Gloria', creed: 'Credo', 'last-gospel': null }[key],
        nature: 'ordinary',
        blocks: [],
        omission: { kind: 'omission', item: 'part', reason: 'plan', codeNumbers: [] },
      })),
    ]);
  });

  it.each([
    ['Gloria sans Credo', 'Gloria', ['creed']],
    ['Credo sans Gloria', 'no Gloria\nCredo', ['gloria']],
  ])('%s : chacun suit sa clé du plan', (_, rule, omitted) => {
    const { parts } = composeTestOrdinary({ rule }).ordinary;
    expect(parts.filter((part) => part.omission !== null).map((part) => part.key)).toEqual(omitted);
  });

  it('forme solennelle : prières de Léon XIII omises', () => {
    expect(listOmissions(composeTestOrdinary(HOLY_THURSDAY), 'leonine-prayers')).toEqual([
      'part : solemn-mass',
    ]);
  });

  it('nature : ordinaire, propre ou les deux ; « _ » ne compte pas', () => {
    const composed = composeTestOrdinary({ rule: FULL_RULE });
    const natures = Object.fromEntries(composed.ordinary.parts.map(({ key, nature }) => [key, nature]));
    expect(natures).toMatchObject({
      kyrie: 'ordinary',
      introit: 'mixed',
      gradual: 'proper',
      canon: 'ordinary',
      preface: 'mixed',
    });
    const common = withOrdo('&graduale', '&graduale\n_');
    expect(readPart(composeTestOrdinary({ common }), 'gradual').nature).toBe('proper');
  });
});

describe('paragraphes et morceaux', () => {
  it('une ligne vide sépare deux paragraphes ; les lignes de l’Ordo qui se suivent font un morceau', () => {
    const { blocks } = readPart(composeTestOrdinary({}), 'canon');
    const first = blocks[0]!.items;
    expect(blocks).toHaveLength(4);
    expect(first).toEqual([
      {
        kind: 'text',
        text: 'v. Te fictum N. et N.',
        nature: 'ordinary',
        token: null,
        parentheses: 'rubric',
        sources: [ordoSource('v. Te fictum N.p et N.b')],
        isJoined: false,
      },
    ]);
    expect(blocks[3]!.items).toMatchObject([
      { text: '!!!VERBA FICTA\n!Post verba', sources: [ordoSource('!!!VERBA FICTA', '!Post verba')] },
    ]);
  });

  it('un crochet sauté coupe le morceau : ses lignes ne se suivent plus', () => {
    const { blocks } = readPart(composeTestOrdinary(PASSION_TUESDAY), 'foot-of-the-altar');
    expect(blocks[1]!.items).toMatchObject([
      { text: 'S. Antiphona ficta' },
      { kind: 'omission', item: 'psalm-42', reason: 'passiontide' },
    ]);
  });

  it('« ter miserere » : la ligne répétée est un morceau à elle, avec la source de l’original', () => {
    const composed = composeTestOrdinary({ rule: 'Ter miserere' });
    const pieces = listPieces(composed, 'communion-preparation').slice(1, 3);
    expect(pieces).toMatchObject([
      {
        text: 'v. Agnus primus\nv. Agnus secundus',
        sources: [ordoSource('v. Agnus primus', 'v. Agnus secundus')],
      },
      { text: 'v. Agnus secundus', sources: [ordoSource('v. Agnus secundus')] },
    ]);
  });

  it('appels d’un propre : la prière est de l’ordinaire, à sa place, avec son jeton', () => {
    const pieces = listPieces(composeTestOrdinary({}), 'introit');
    expect(pieces.map(({ text, nature, token }) => [text, nature, token])).toEqual([
      ['!Ps 1:1\nv. Introitus fictus', 'proper', '&introitus'],
      ['V. Doxologia ficta\nR. Responsum fictum', 'ordinary', '&Gloria'],
      ['v. Introitus fictus', 'proper', '&introitus'],
    ]);
    expect(pieces.map((piece) => piece.sources[0]?.section)).toEqual(['Introitus', 'Gloria', 'Introitus']);
  });

  it('sources d’un morceau de propre : celles de toute la section composée', () => {
    const own = {
      domain: 'missa',
      file: 'Sancti/07-07',
      section: 'Introitus',
      condition: 'rubrica 1960',
      text: 'v. Pars propria\n&Gloria\n@Commune/Ficta:Introitus',
      isDayDependent: true,
    } as const;
    const headers = [own, ...missaSections('Commune/Ficta', { Introitus: 'v. Pars communis' })];
    const composed = composeTestOrdinary({ headers });
    const proper = listPieces(composed, 'introit').filter(({ nature }) => nature === 'proper');
    expect(proper.map((piece) => piece.text)).toEqual(['v. Pars propria', 'v. Pars communis']);
    const { sources } = composed.mass.sections.find(({ section }) => section === 'Introitus')!;
    expect(sources.map(({ file }) => file)).toEqual(['Sancti/07-07', 'Commune/Ficta']);
    const whole = sources.map((source) => ({ ...source, lines: null }));
    expect(proper.map((piece) => piece.sources)).toEqual([whole, whole]);
  });

  it('parenthèses : dites dans un propre, rubrique ailleurs', () => {
    const composed = composeTestOrdinary({});
    expect(listPieces(composed, 'introit').map((piece) => piece.parentheses)).toEqual([
      'said',
      'rubric',
      'said',
    ]);
    expect(listPieces(composed, 'canon').every((piece) => piece.parentheses === 'rubric')).toBe(true);
  });

  it('appel qui se cite lui-même : la lecture s’arrête, l’appel reste visible', () => {
    const composed = composeTestOrdinary({
      common: withCommon('Ordo/Prayers', 'Deo gratias', '$Deo gratias'),
    });
    expect(listPieceTexts(composed, 'last-gospel')).toContain('$Deo gratias');
  });

  it('dernier Évangile : ses répons sont des appels ; ordinaire', () => {
    expect(
      listPieces(composeTestOrdinary({}), 'last-gospel').map(({ text, token }) => [text, token]),
    ).toEqual([
      ['V. Ante ultimum', null],
      ['V. Initium fictum', '&Ultimaev'],
      ['R. Gloria ficta', '$Gloria tibi'],
      ['!Fict. 1, 1\nTextus ultimus', '&Ultimaev'],
      ['R. Gratias fictas', '$Deo gratias'],
      ['!Post ultimum', null],
    ]);
  });
});

describe('appels de l’Ordo', () => {
  const readDismissal = (day: TestMassDay) => listPieces(composeTestOrdinary(day), 'conclusion')[1];

  it.each([
    ['ite', {}, 'V. Ite fictum\nR. Responsum Ite', [1, 2]],
    [
      'ite-alleluia',
      { date: '2026-04-07', file: 'Tempora/Pasc0-2', rank: 'Feria tertia;;Duplex I classis;;7' },
      'V. Ite alleluia fictum\nR. Responsum Ite alleluia',
      [3, 4],
    ],
    [
      'benedicamus',
      { rule: 'Benedicamus Domino' },
      'V. Benedicamus fictum\nR. Responsum Benedicamus',
      [5, 6],
    ],
    ['requiescant', REQUIEM, 'V. Requiescant fictum\nR. Responsum Requiescant', [7, 8]],
  ])('renvoi : %s', (_, day, text, lines) => {
    expect(readDismissal(day)).toMatchObject({ text, token: '&itemissaest', sources: [{ lines }] });
  });

  it('Gloria Patri : « Réquiem » aux défunts, omis au temps de la Passion, à l’introït et au Lavabo', () => {
    for (const day of [REQUIEM, { rule: 'vide C9' }])
      expect(listPieceTexts(composeTestOrdinary(day), 'introit')).toContain('V. Requies ficta\nR. Lux ficta');
    expect(listOmissions(composeTestOrdinary(REQUIEM), 'offertory')).toEqual(['gloria-patri : requiem']);
    const passion = composeTestOrdinary(PASSION_TUESDAY);
    // CR n. 428 : l'introït ; le Code ne dit rien du Lavabo.
    expect(listOmissions(passion, 'introit')).toEqual(['gloria-patri : passiontide, 428']);
    expect(listOmissions(passion, 'offertory')).toEqual(['gloria-patri : passiontide']);
  });

  it('« LectioL » : le Dominus vobiscum de la collecte est au propre', () => {
    const composed = composeTestOrdinary({ rule: 'LectioL2' });
    expect(listOmissions(composed, 'collect')).toEqual(['dominus-vobiscum : ember-lessons']);
    expect(listPieceTexts(composed, 'collect')[0]).toBe('!Rubrica collectæ');
  });

  it('« Passio » : pas de dialogue de l’Ordo', () => {
    const composed = composeTestOrdinary({ rule: 'Passio' });
    expect(listOmissions(composed, 'gospel')).toEqual(['gospel-dialogue : passion-gospel, 472']);
    expect(listPieceTexts(composed, 'gospel')).toEqual(['v. Evangelium fictum']);
  });

  it('communion des fidèles : une omission, « texte donné à part »', () => {
    expect(listOmissions(composeTestOrdinary({}), 'communion-preparation')).toEqual([
      'kiss-of-peace : low-mass',
      'communion-of-the-faithful : linked-text',
    ]);
  });

  it('défunts : numéros du Code des omissions', () => {
    const composed = composeTestOrdinary(REQUIEM);
    expect(listOmissions(composed, 'foot-of-the-altar')).toEqual(['psalm-42 : requiem, 425b']);
    expect(listOmissions(composed, 'conclusion')).toEqual(['blessing : requiem, 508']);
  });
});

describe('canon : phrases jointes', () => {
  const readJoined = (day: TestMassDay) =>
    listPieces(composeTestOrdinary(day), 'canon').map(({ text, nature, isJoined }) => [
      text.split('\n')[0],
      nature,
      isJoined,
    ]);

  it('jour ordinaire : la fin du Communicantes et du Hanc igitur continue sa phrase', () => {
    expect(readJoined({})).toEqual([
      ['v. Te fictum N. et N.', 'ordinary', false],
      ['v. Textus C-common1962', 'ordinary', false],
      ['et ficti apostoli', 'ordinary', true],
      ['(Rubrica ficta:)', 'ordinary', false],
      ['quæsumus ficti', 'ordinary', true],
      ['!!!VERBA FICTA', 'ordinary', false],
    ]);
  });

  it('octave de Pâques : inserts propres ; celui du Hanc igitur continue aussi la phrase', () => {
    const easterTuesday = { date: '2026-04-07', file: 'Tempora/Pasc0-2', rank: 'Feria;;Duplex I classis;;7' };
    expect(readJoined(easterTuesday).slice(1, 5)).toEqual([
      ['v. Textus C-Pasc1962', 'proper', false],
      ['et ficti apostoli', 'ordinary', true],
      ['(Rubrica ficta:)', 'ordinary', false],
      ['v. Textus H-Pent', 'proper', true],
    ]);
  });

  it('une ligne vide après l’appel finit la phrase', () => {
    const common = withOrdo('&communicantes\n', '&communicantes\n\n');
    expect(readJoined({ common })[2]).toEqual(['et ficti apostoli', 'ordinary', false]);
  });

  it('Communicantes du formulaire : rien n’est joint après lui', () => {
    const day = { rule: 'Communicantes', sections: { Communicantes: 'v. Memoria ficta' } };
    expect(readJoined(day)).toEqual([
      ['v. Te fictum N. et N.', 'ordinary', false],
      ['v. Memoria ficta', 'proper', false],
      ['!!!VERBA FICTA', 'ordinary', false],
    ]);
  });
});

describe('textes absents : dits, jamais remplacés', () => {
  it.each([
    ['Per Dominum', 'collect', '⟦manquant Ordo/Prayers:Per Dominum⟧'],
    ['IteMissa', 'conclusion', '⟦manquant Ordo/Prayers:IteMissa⟧'],
    ['Ultima Evangelium', 'last-gospel', '⟦manquant Ordo/Prayers:Ultima Evangelium⟧'],
  ] as const)('prière %s', (section, key, mark) => {
    const composed = composeTestOrdinary({ common: withCommon('Ordo/Prayers', section, null) });
    const piece = listPieces(composed, key).find((candidate) => candidate.text === mark);
    expect(piece).toMatchObject({ sources: [] });
  });

  it('dernier Évangile propre (option du registre) : absent de la base', () => {
    const composed = composeTestOrdinary(
      {
        date: '2026-03-29',
        file: 'Tempora/Quad6-0',
        rank: 'Dominica in Palmis;;Semiduplex Dominica I classis;;6.9',
      },
      { overrides: { palmSundayLastGospel: 'proper-without-procession' } },
    );
    expect(listPieces(composed, 'last-gospel')[1]).toMatchObject({
      text: '⟦manquant Tempora/Quad6-0:Ultima Evangelium⟧',
      nature: 'proper',
      sources: [],
    });
  });

  it('fonction inconnue dans l’Ordo', () => {
    const common = withOrdo('&Communio_Populi', '&Ignotum');
    expect(listPieceTexts(composeTestOrdinary({ common }), 'communion-preparation')).toContain(
      '⟦manquant &Ignotum⟧',
    );
  });
});

describe('parties ajoutées', () => {
  const PRELUDE = [
    '!!Titulus fictus',
    '!Rubrica N.p',
    '_',
    'v. Textus primus',
    '_',
    '`_ ',
    'v. Textus alter N.b',
    '$Per Dominum',
    '',
    ' ',
    'v. Textus tertius',
    '',
  ].join('\n');

  it('[Prelude] : paragraphes, un « _ » seul reste dans le morceau, noms remplacés, appels développés', () => {
    const composed = composeTestOrdinary({ rule: 'Prelude', sections: { Prelude: PRELUDE } });
    const { title, nature, blocks } = readPart(composed, 'prelude');
    expect({ title, nature }).toEqual({ title: null, nature: 'mixed' });
    expect(blocks.map((block) => block.items.map((item) => (item.kind === 'text' ? item.text : '')))).toEqual(
      [
        ['!!Titulus fictus\n!Rubrica N.\n_\nv. Textus primus'],
        ['v. Textus alter N.', 'r. Per fictum\nR. Finis'],
        ['v. Textus tertius'],
      ],
    );
    expect(blocks[0]!.items[0]).toMatchObject({
      nature: 'proper',
      token: null,
      parentheses: 'rubric',
      sources: [{ file: 'Sancti/07-07', section: 'Prelude', lines: null }],
    });
  });

  it('« Full text » : [Prelude] seule, sans l’Ordo', () => {
    const composed = composeTestOrdinary({ rule: 'Full text', sections: { Prelude: 'Textus solus' } });
    expect(composed.ordinary.isFullText).toBe(true);
    expect(listKeys(composed)).toEqual(['prelude']);
    expect(listPieceTexts(composed, 'prelude')).toEqual(['Textus solus']);
  });
});
