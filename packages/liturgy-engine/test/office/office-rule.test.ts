// Lecture fermée d'une [Rule] (lot L3 ; ADR 0010, 5.2 ; docs/office.md, section 11), sans base. Chaque mot est lu
// comme Divinum Officium le lit : même motif, même casse, même ordre. Les règles des exemples sont celles de la base
// (fichier cité) ; les autres sont fabriquées pour un seul cas.
import { describe, expect, it } from 'vitest';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { findRuleWord, omitsSection, readOfficeRule, RULE_WORDS } from '../../src/office/office-rule.ts';
import type { MatinsRule, OfficeRule, OrationRule } from '../../src/office/office-types.ts';

const read = (...lines: readonly string[]): OfficeRule => readOfficeRule(parseRuleLines(lines.join('\n')));

/** Règle sans aucun mot : la lecture d'une section vide ou absente. */
const EMPTY = readOfficeRule(parseRuleLines(null));

type Expected = Partial<Omit<OfficeRule, 'matins' | 'oration'>> & {
  readonly matins?: Partial<MatinsRule>;
  readonly oration?: Partial<OrationRule>;
};

/** Règle qui ne dit que `expected` : tout autre champ garde sa valeur vide. */
const only = (expected: Expected): OfficeRule => ({
  ...EMPTY,
  ...expected,
  matins: { ...EMPTY.matins, ...expected.matins },
  oration: { ...EMPTY.oration, ...expected.oration },
});

const omissions = (...sections: readonly string[]) =>
  sections.map((section) => ({ section, isMatinsOnly: false }));

describe('règle vide', () => {
  it('chaque champ a sa valeur vide, et aucun mot n’est inconnu', () => {
    expect(EMPTY).toEqual({
      majorHourPsalms: 'season',
      minorHourPsalms: 'season',
      hasPsalm53AtPrime: false,
      hasSecondLaudsScheme: false,
      fifthVespersPsalm: { psalm: null, secondVespersPsalm: null, isIgnored: false },
      minorHourAntiphons: 'season',
      omissions: [],
      chapterReplacement: 'never',
      hasRequiemInsteadOfGloria: false,
      hasOnlyAveAtOpening: false,
      hasSpecialConclusion: false,
      omitsPretiosa: false,
      usesConfessorHymn: false,
      allowsFerialPreces: false,
      hasLitanyAtLauds: false,
      doxology: null,
      matins: {
        hasNineLessons: false,
        forcesNineLessons: false,
        isVotiveNocturn: false,
        specialAntiphonNumber: null,
        hasSecondInvitatoryForm: false,
        hasPluralBlessing: false,
        hasNoBlessings: false,
        firstLesson: null,
        firstNocturnOnlyIn: null,
        usesOccurringScripture: false,
        lessonsFromCommune: [],
        apostleBooks: [],
        specialLesson: null,
        hasFerialResponsories: false,
        teDeum: 'season',
      },
      oration: {
        hasSundayCollect: false,
        isWithinEpiphanyOctave: false,
        hasSingleConclusion: false,
        isLimited: false,
        omitsAllCommemorations: false,
        hasNoCommemoration: false,
        ignoresOwnCommemoration: false,
        hasNoSundayCommemoration: false,
      },
      unknownWords: [],
    });
  });
});

/**
 * Un mot, une ligne : le mot change son champ et aucun autre. Un champ branché sur un mauvais motif, ou un motif qui
 * en lit deux, fait échouer.
 */
const SINGLE_WORDS: readonly (readonly [string, Expected])[] = [
  // Matines.
  ['9 lectiones', { matins: { hasNineLessons: true } }],
  ['9 lectiones;', { matins: { hasNineLessons: true } }],
  ['9 Lectiones', { matins: { hasNineLessons: true } }],
  ['9 lectiones 1960', { matins: { hasNineLessons: true, forcesNineLessons: true } }],
  ['9 Lectiones 1960', { matins: { hasNineLessons: true, forcesNineLessons: true } }],
  ['Votive nocturn', { matins: { isVotiveNocturn: true } }],
  ['Ant Matutinum 11 special', { matins: { specialAntiphonNumber: 11 } }],
  ['Ant Matutinum 12 special', { matins: { specialAntiphonNumber: 12 } }],
  ['Invit2', { matins: { hasSecondInvitatoryForm: true } }],
  ['Quorum Festum', { matins: { hasPluralBlessing: true } }],
  ['Special Lectio 3', { matins: { specialLesson: 3 } }],
  ['Lectio1 tempora', { matins: { firstLesson: 'tempora' } }],
  ['Lectio1 TempNat', { matins: { firstLesson: 'christmas-season' } }],
  ['Lectio1 OctNat', { matins: { firstLesson: 'christmas-octave' } }],
  ['Lectio1 Quad', { matins: { firstNocturnOnlyIn: 'lent' } }],
  ['Lectio1 QT', { matins: { firstNocturnOnlyIn: 'ember-days' } }],
  ['scriptura1960', { matins: { usesOccurringScripture: true } }],
  ['Responsory Feria', { matins: { hasFerialResponsories: true } }],
  ['Feria Te Deum', { matins: { teDeum: 'forced' } }],
  ['no Te Deum', { matins: { teDeum: 'omitted' } }],
  ['StJamesRule=Jas', { matins: { apostleBooks: ['Jas'] } }],
  ['StJamesRule=1 Joannes', { matins: { apostleBooks: ['1 Joannes'] } }],
  ['StJamesRule=Joannes|Apo', { matins: { apostleBooks: ['Joannes', 'Apo'] } }],
  // Psaumes et antiennes.
  ['Psalmi Dominica', { majorHourPsalms: 'sunday', minorHourPsalms: 'sunday' }],
  ['Psalmi Dominica;', { majorHourPsalms: 'sunday', minorHourPsalms: 'sunday' }],
  ['Psalmi dominica', { majorHourPsalms: 'sunday', minorHourPsalms: 'sunday' }],
  ['Psalmi minores Dominica', { minorHourPsalms: 'sunday' }],
  ['Antiphonas horas', { minorHourAntiphons: 'lauds' }],
  ['Antiphonas Horas', { minorHourAntiphons: 'lauds' }],
  ['Minores sine Antiphona;', { minorHourAntiphons: 'none' }],
  ['Horas1960 feria', { minorHourPsalms: 'feria' }],
  ['Prima=53', { hasPsalm53AtPrime: true }],
  ['Laudes 2', { hasSecondLaudsScheme: true }],
  ['Psalm5 Vespera=116', { fifthVespersPsalm: { psalm: 116, secondVespersPsalm: null, isIgnored: false } }],
  ['Psalm5 vespera=116', { fifthVespersPsalm: { psalm: 116, secondVespersPsalm: null, isIgnored: false } }],
  ['Psalm5 Vespera3=138', { fifthVespersPsalm: { psalm: null, secondVespersPsalm: 138, isIgnored: false } }],
  ['no Psalm5', { fifthVespersPsalm: { psalm: null, secondVespersPsalm: null, isIgnored: true } }],
  // Parties omises ou remplacées.
  ['Capitulum Versum 2;', { chapterReplacement: 'all-hours' }],
  ['Capitulum Versum 2 ad Laudes tantum', { chapterReplacement: 'lauds' }],
  ['Capitulum Versum 2 ad Laudes et Vesperas', { chapterReplacement: 'lauds-and-vespers' }],
  ['Special Conclusio', { hasSpecialConclusion: true }],
  ['Requiem gloria', { hasRequiemInsteadOfGloria: true }],
  ['Ave only', { hasOnlyAveAtOpening: true }],
  ['ex C9', { omitsPretiosa: true }],
  ['Preces feriales', { allowsFerialPreces: true }],
  ['Preces Feriales', { allowsFerialPreces: true }],
  ['Laudes Litania', { hasLitanyAtLauds: true }],
  ['Doxology=Heart', { doxology: 'Heart' }],
  // Oraison et mémoires.
  ['Oratio Dominica', { oration: { hasSundayCollect: true } }],
  ['Infra octavam Epiphaniæ Domini', { oration: { isWithinEpiphanyOctave: true } }],
  ['Sub unica concl', { oration: { hasSingleConclusion: true } }],
  ['no commemoratio;', { oration: { hasNoCommemoration: true } }],
  ['No Commemoration', { oration: { hasNoCommemoration: true } }],
  ['nocomm1960', { oration: { ignoresOwnCommemoration: true } }],
  ['No Sunday Commemoratio', { oration: { hasNoSundayCommemoration: true } }],
  // Deux mots sur une ligne.
  ['Limit Benedictiones Oratio', { matins: { hasNoBlessings: true }, oration: { isLimited: true } }],
  // Communs : « C4 » et « C5 » changent l'hymne (`sp` l. 539), avec ou sans « mtv » ; aucun autre.
  ['vide C4;mtv', { usesConfessorHymn: true }],
  ['vide C5b;', { usesConfessorHymn: true }],
  ['vide aliquibus locis/C4b-3', { usesConfessorHymn: true }],
  ['vide C2b;-1', {}],
  ['vide C3a-1;', {}],
  ['ex Sancti/12-25 ', {}],
  ['ex Tempora/Pasc5-4; ', {}],
  ['ex C10b', {}],
];

describe('un mot, un champ', () => {
  it.each(SINGLE_WORDS)('« %s »', (line, expected) => {
    expect(read(line)).toEqual(only(expected));
  });

  it('chaque mot « read » de la table est essayé ici ou dans les règles entières', () => {
    const tried = [
      ...SINGLE_WORDS.map(([line]) => line),
      'in 2 Nocturno Lectiones ex C8 in 3 loco',
      'in 1 Nocturno Lectiones ex Commune 1 loco',
      'Omit ad Matutinum Incipit Invitatorium Hymnus',
      'Omit Preces',
    ].map(findRuleWord);
    expect(RULE_WORDS.filter((word) => word.use === 'read' && !tried.includes(word))).toEqual([]);
  });
});

describe('casse : là où DO n’écrit pas « /i », une autre casse n’est pas lue, et la ligne reste inconnue', () => {
  it.each(['quorum festum', 'No Te Deum', 'special lectio 3', 'EX C9', 'vide c4'])('« %s »', (line) => {
    expect(read(line)).toEqual(only({ unknownWords: [line] }));
  });

  it('« omit ad matutinum » ne borne rien : DO omettrait à toute heure (`sp` l. 95) ; ligne inconnue', () => {
    const rule = read('Omit ad matutinum Hymnus');
    expect(rule.omissions.every(({ isMatinsOnly }) => !isMatinsOnly)).toBe(true);
    expect(rule.unknownWords).toEqual(['Omit ad matutinum Hymnus']);
  });

  it.each(['limit benedictiones oratio', 'LIMIT BENEDICTIONES ORATIO'])(
    '« %s » : DO se contredit (`or` l. 159 le lit, `sp` l. 260 non) ; les champs suivent « /i », la ligne se signale',
    (line) => {
      expect(read(line)).toEqual(
        only({ matins: { hasNoBlessings: true }, oration: { isLimited: true }, unknownWords: [line] }),
      );
    },
  );
});

describe('casse : là où DO écrit « /i », toute casse est lue', () => {
  const CASE_SENSITIVE = /^(?:Quorum Festum|Special Lectio|no Te Deum|ex |vide |Doxology|StJamesRule|Limit )/;
  const lines = SINGLE_WORDS.map(([line]) => line).filter((line) => !CASE_SENSITIVE.test(line));

  it.each(lines)('« %s », en majuscules et en minuscules', (line) => {
    expect(read(line.toUpperCase())).toEqual(read(line));
    expect(read(line.toLowerCase())).toEqual(read(line));
  });

  it('« Doxology= » : le temps reste comme il est écrit', () => {
    expect(read('DOXOLOGY=Corp')).toEqual(only({ doxology: 'Corp' }));
    expect(read('Doxology=corp').doxology).toBe('corp');
  });

  it('« StJamesRule= » : le livre reste comme il est écrit', () => {
    expect(read('STJAMESRULE=Jas').matins.apostleBooks).toEqual(['Jas']);
    expect(read('stjamesrule=jas').matins.apostleBooks).toEqual(['jas']);
  });

  it('« omit … », verset à la place du capitule, leçons du commun', () => {
    const omit = read('omit hymnus preces');
    expect(omit.omissions).toEqual(omissions('hymnus', 'preces'));
    expect([omit.allowsFerialPreces, omitsSection(omit, 'Hymnus', 'lauds')]).toEqual([false, true]);
    expect(read('IN 2 NOCTURNO LECTIONES EX COMMUNE IN 3 LOCO')).toEqual(
      only({ matins: { lessonsFromCommune: [{ nocturn: 2, commune: null, place: 3 }] } }),
    );
    expect(read('in 1 nocturno lectiones ex commune 1 loco').unknownWords).toEqual([]);
  });
});

describe('ordre des tests de DO', () => {
  it('*Te Deum* : « no Te Deum » passe avant « Feria Te Deum » (`sm` l. 1515, 1521)', () => {
    expect(read('Feria Te Deum', 'no Te Deum').matins.teDeum).toBe('omitted');
  });

  it('« Horas1960 feria » passe après « Psalmi Dominica », et l’emporte aux petites heures (`ps` l. 98-110)', () => {
    for (const lines of [
      ['Psalmi Dominica', 'Horas1960 feria'],
      ['Horas1960 feria', 'Psalmi Dominica'],
    ]) {
      const rule = read(...lines);
      expect([rule.majorHourPsalms, rule.minorHourPsalms]).toEqual(['sunday', 'feria']);
    }
  });

  it('triduum : « Minores sine Antiphona » l’emporte sur « Antiphonas horas » (`ps` l. 261)', () => {
    expect(read('Antiphonas horas', 'Minores sine Antiphona').minorHourAntiphons).toBe('none');
  });

  it('Ier nocturne : Noël passe avant « tempora » (`sm` l. 818, 822) ; Carême et 1960 se lisent à part', () => {
    const { matins } = read('Lectio1 tempora', 'Lectio1 OctNat', 'Lectio1 Quad', 'scriptura1960');
    expect(matins.firstLesson).toBe('christmas-octave');
    expect(matins.firstNocturnOnlyIn).toBe('lent');
    expect(matins.usesOccurringScripture).toBe(true);
  });

  it('« Omit … Preces » passe avant « Preces » (`pc` l. 17, 27)', () => {
    expect(read('Omit Preces').allowsFerialPreces).toBe(false);
    expect(read('Omit Hymnus Preces Suffragium;', 'Preces feriales').allowsFerialPreces).toBe(false);
  });

  it('les deux psaumes des Vêpres se lisent à part, dans un ordre ou dans l’autre (`ps` l. 582-585)', () => {
    const expected = { psalm: 116, secondVespersPsalm: 138, isIgnored: false };
    expect(read('Psalm5 Vespera=116', 'Psalm5 Vespera3=138').fifthVespersPsalm).toEqual(expected);
    expect(read('Psalm5 Vespera3=138', 'Psalm5 Vespera=116').fifthVespersPsalm).toEqual(expected);
  });
});

describe('parties omises (`sp` l. 89-95)', () => {
  it('Épiphanie : à Matines seulement', () => {
    const rule = read('Omit ad Matutinum Incipit Invitatorium Hymnus');
    expect(rule.omissions).toEqual([
      { section: 'Incipit', isMatinsOnly: true },
      { section: 'Invitatorium', isMatinsOnly: true },
      { section: 'Hymnus', isMatinsOnly: true },
    ]);
    expect(omitsSection(rule, 'Hymnus', 'matins')).toBe(true);
    expect(omitsSection(rule, 'Hymnus', 'lauds')).toBe(false);
    expect(omitsSection(rule, 'Psalmi', 'matins')).toBe(false);
  });

  it('« ad Matutinum » borne chaque ligne « Omit » de la règle, où qu’il soit', () => {
    const rule = read('Omit Preces', 'Omit ad Matutinum Hymnus');
    expect(rule.omissions.map(({ isMatinsOnly }) => isMatinsOnly)).toEqual([true, true]);
    expect(omitsSection(rule, 'Preces', 'lauds')).toBe(false);
  });

  it('triduum : le titre se compare par le début, « Conclusion » omet #Conclusio', () => {
    const rule = read(
      'Omit Incipit Invitatorium Hymnus Capitulum Lectio Commemoratio Antiphona finalis Preces Suffragium Conclusion Martyrologium De Officium Capituli',
    );
    expect(rule.unknownWords).toEqual([]);
    for (const title of [
      'Incipit',
      'Invitatorium',
      'Hymnus',
      'Capitulum',
      'Lectio',
      'Commemoratio',
      'Antiphona',
      'Preces',
      'Suffragium',
      'Conclusio',
      'Martyrologium',
      'De',
    ]) {
      expect(omitsSection(rule, title, 'compline'), title).toBe(true);
    }
    for (const title of ['Psalmi', 'Canticum:', 'Oratio'])
      expect(omitsSection(rule, title, 'compline'), title).toBe(false);
  });

  it('sans la casse, « mute » compris : 5 janvier, Petit Office', () => {
    expect(omitsSection(read('Omit preces'), 'Preces', 'lauds')).toBe(true);
    expect(read('Omit Suffragium mute').omissions).toEqual(omissions('Suffragium'));
  });

  it('« Omit » se cherche dans toute la ligne, sans ancre (`sp` l. 89) ; la ligne reste inconnue', () => {
    const rule = read('Festum Domini Omit Preces');
    expect(rule.omissions).toEqual(omissions('Preces'));
    expect(omitsSection(rule, 'Preces', 'lauds')).toBe(true);
    expect(rule.unknownWords).toEqual(['Festum Domini Omit Preces']);
  });

  it('« Omit … Commemoratio » : le mot doit être le deuxième au moins (`or` l. 248)', () => {
    expect(read('Omit Hymnus Preces Suffragium Commemoratio;').oration.omitsAllCommemorations).toBe(true);
    // DO demande deux espaces : « omit », un texte même vide, puis « commemoratio ».
    expect(read('Omit Commemoratio').oration.omitsAllCommemorations).toBe(false);
  });
});

describe('leçons prises à un commun (`sm` l. 968-985)', () => {
  const lessons = (...lines: readonly string[]) => read(...lines).matins.lessonsFromCommune;

  it('commun du jour, commun nommé, série', () => {
    expect(
      lessons(
        'In 3 nocturno lectiones ex C5b in 3 loco',
        'in 1 Nocturno Lectiones ex Commune in 2 loco;',
        'in 2 Nocturno Lectiones ex Communi in 4 loco',
      ),
    ).toEqual([
      { nocturn: 1, commune: null, place: 2 },
      { nocturn: 2, commune: null, place: 4 },
      { nocturn: 3, commune: 'C5b', place: 3 },
    ]);
  });

  it('« in 1 loco » : la section simple ; « 1 loco », sans « in » (22 novembre) : la même', () => {
    expect(lessons('in 1 Nocturno Lectiones ex Commune in 1 loco')).toEqual([
      { nocturn: 1, commune: null, place: null },
    ]);
    const cecilia = read('in 1 Nocturno Lectiones ex Commune 1 loco');
    expect(cecilia.matins.lessonsFromCommune).toEqual([{ nocturn: 1, commune: null, place: null }]);
    expect(cecilia.unknownWords).toEqual([]);
  });

  it('un nom que le motif de DO ne prend pas entier : commun du jour, et ligne inconnue', () => {
    const rule = read('in 3 Nocturno Lectiones ex C2-1 in 2 loco');
    expect(rule.matins.lessonsFromCommune).toEqual([{ nocturn: 3, commune: null, place: null }]);
    expect(rule.unknownWords).toHaveLength(1);
  });
});

describe('livre d’un apôtre (`sm` l. 905)', () => {
  it('un nom que le motif de DO ne prend pas entier : aucun livre, et ligne inconnue', () => {
    const rule = read('StJamesRule=Judæ');
    expect(rule.matins.apostleBooks).toEqual([]);
    expect(rule.unknownWords).toEqual(['StJamesRule=Judæ']);
  });
});

describe('mots proches d’un mot lu : les motifs de DO ne les prennent pas', () => {
  it.each([
    ['Quarum festum', 'Sancti/03-06'],
    ['nor commemoratio', 'Sancti/06-29'],
    ['Psalm5Vespera=116', 'Sancti/01-25'],
    ['Vespera Defunctorum', 'Sancti/11-02oct'],
  ])('« %s » (%s) : connue, et sans aucun effet', (line) => {
    expect(read(line)).toEqual(EMPTY);
    expect(findRuleWord(line)?.use).toBe('never-read');
  });
});

describe('mots ignorés', () => {
  it.each([
    ['precedence', ['Festum Domini', 'Tempora none', 'No prima Vespera', 'no secunda vesperas']],
    ['not-ported', ['Initia cum responsory']],
    ['other-versions', ['1 nocturn;', '1 et 2 lectiones', '3 lectiones', 'Matins simplex', 'Contract8']],
    ['other-versions', ['no93', 'No suffragium', 'Feria']],
    ['mass', ['Gloria', 'no Gloria', 'Credo', 'CredoDA', 'no Credo', 'Comkey=20', 'Sequentia']],
    ['mass', ['Prefatio=Maria=veneratione;', 'Suffr=Maria3;Ecclesiæ,Papa;;', 'Suffragium=Maria3;;']],
    ['mass', ['Evangelium non appropriatum']],
    ['never-read', ['Duplex', 'proprium', 'proper', 'Divinum auxilium', 'Responsory9', 'commemoratio3']],
    ['never-read', ['Una Antiphona', 'Versum Feria', 'Special Benedictio', 'Commemoratio3', 'Proper;']],
    ['never-read', ['Symbolum Athanasium(rubrica tridentina)', 'Ipsa Virgo Virginum', 'BMV', 'Domini']],
    ['commune', ['m.t.v.', 'ex Sancti/01-06', 'vide C10']],
  ] as const)('%s : aucun champ, aucun mot inconnu (%j)', (use, lines) => {
    for (const line of lines) {
      expect(read(line), line).toEqual(EMPTY);
      expect(findRuleWord(line)?.use, line).toBe(use);
    }
  });
});

describe('lecture fermée', () => {
  it('une ligne inconnue reste telle quelle, à côté des mots lus', () => {
    const rule = read('9 lectiones', 'Psalmi ex Psalterio', 'Oratio Dominica');
    expect(rule.unknownWords).toEqual(['Psalmi ex Psalterio']);
    expect(rule.matins.hasNineLessons).toBe(true);
    expect(rule.oration.hasSundayCollect).toBe(true);
  });

  it.each(['Psalmi ex Psalterio;', 'Gloria responsory(rubrica 1960)'])(
    '« %s » : la fin de ligne, ôtée pour chercher le mot, reste dans la ligne rendue',
    (line) => {
      expect(read(line).unknownWords).toEqual([line]);
    },
  );

  it('un mot connu suivi d’autre chose n’est pas couvert : DO le lirait, la ligne se signale quand même', () => {
    const rule = read('9 lectiones secundum Romanos', 'Omit Hymnus Psalmi', 'vide C4 Preces feriales');
    expect(rule.unknownWords).toEqual([
      '9 lectiones secundum Romanos',
      'Omit Hymnus Psalmi',
      'vide C4 Preces feriales',
    ]);
  });

  it('les mots que DO lirait en 1960, mais qu’aucun office du jour ne porte, ne passent pas', () => {
    const lines = [
      'Psalmi ex Psalterio',
      'Psalmi Feria',
      'Gloria responsory',
      'Matutinum et Laudes Defunctorum',
      'Capitulum Versum 2 nisi ad Laudes',
      '12 lectiones',
    ];
    expect(read(...lines).unknownWords).toEqual(lines);
  });

  it('une condition collée à la fin d’une ligne est inerte : Samedi saint', () => {
    const rule = read('Limit Benedictiones Oratio(rubrica 1955 aut rubrica 196)');
    expect(rule).toEqual(read('Limit Benedictiones Oratio'));
    expect(rule.oration.isLimited).toBe(true);
  });
});

describe('règles entières de la base', () => {
  it('2 octobre, `Sancti/10-02` : dimanche à Laudes et à Vêpres, férie aux petites heures', () => {
    const rule = read(
      'vide C4;',
      '9 lectiones',
      'Psalmi Dominica',
      'Antiphonas horas',
      'Psalm5 Vespera=116',
      'Psalm5 Vespera3=137',
      'Horas1960 feria',
    );
    expect(rule).toEqual(
      only({
        majorHourPsalms: 'sunday',
        minorHourPsalms: 'feria',
        minorHourAntiphons: 'lauds',
        fifthVespersPsalm: { psalm: 116, secondVespersPsalm: 137, isIgnored: false },
        usesConfessorHymn: true,
        matins: { hasNineLessons: true },
      }),
    );
  });

  it('2 novembre, `Sancti/11-02`', () => {
    const rule = read(
      'ex C9',
      'Psalmi Dominica',
      'Antiphonas horas',
      'Special Conclusio',
      'Capitulum Versum 2 ad Laudes et Vesperas',
      'Omit Incipit Hymnus Capitulum Lectio Preces Commemoratio Suffragium',
      'Limit Benedictiones Oratio',
      'Requiem gloria',
      '9 lectiones',
      'Responsory9',
      'no Te Deum',
      'No prima Vespera',
    );
    expect(rule).toEqual(
      only({
        majorHourPsalms: 'sunday',
        minorHourPsalms: 'sunday',
        minorHourAntiphons: 'lauds',
        omissions: omissions(
          'Incipit',
          'Hymnus',
          'Capitulum',
          'Lectio',
          'Preces',
          'Commemoratio',
          'Suffragium',
        ),
        chapterReplacement: 'lauds-and-vespers',
        hasRequiemInsteadOfGloria: true,
        hasSpecialConclusion: true,
        omitsPretiosa: true,
        matins: { hasNineLessons: true, hasNoBlessings: true, teDeum: 'omitted' },
        oration: { isLimited: true, omitsAllCommemorations: true },
      }),
    );
  });

  it('Petit Office, `Commune/C12Q`', () => {
    expect(
      read(
        'Ave only',
        'Doxology=Nat',
        'Omit Suffragium',
        'Special Benedictio',
        'Votive nocturn',
        'no Te Deum',
      ),
    ).toEqual(
      only({
        hasOnlyAveAtOpening: true,
        doxology: 'Nat',
        omissions: omissions('Suffragium'),
        matins: { isVotiveNocturn: true, teDeum: 'omitted' },
      }),
    );
  });
});
