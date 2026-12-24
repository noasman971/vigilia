// Script de l'ordinaire (`propers.pl`, `specials` l. 21-113) : crochets, règles « omit », formes de la
// messe, Passion, « ter miserere », Communicantes du formulaire, noms du pape et de l'évêque. Certaines
// branches n'ont aucun cas en 2020-2050 : elles sont testées ici seulement. Ordo de remplissage.
import { describe, expect, it } from 'vitest';
import { ORDINARY_HOOK_NAMES } from '../../src/mass/ordinary/ordinary-hooks.ts';
import { readCallToken, type OrdinaryScriptLine } from '../../src/mass/ordinary/ordinary-script.ts';
import {
  composeTestOrdinary,
  findOrdoLine,
  ORDINARY_HEADERS,
  TEST_ORDO,
  type TestMassDay,
} from '../support/mass-ordinary.ts';

/** Une ligne, écrite court : texte, appel, « # titre », « [omis …] », rien pour une ligne vide. */
function describeLine(line: OrdinaryScriptLine): string {
  if (line.kind === 'text') return line.text;
  if (line.kind === 'call') return line.token;
  if (line.kind === 'title') return `# ${line.title}`;
  return line.kind === 'omission' ? `[${line.omission.item} ${line.omission.reason}]` : '';
}

/** Script d'un jour, lignes vides ôtées. */
const readScript = (day: TestMassDay = {}, settings = {}): string[] =>
  composeTestOrdinary(day, settings)
    .script.lines.map(describeLine)
    .filter((line) => line !== '');

/** Lignes entre deux lignes du script, bornes comprises. */
function cut(lines: readonly string[], from: string, to: string): readonly string[] {
  return lines.slice(lines.indexOf(from), lines.indexOf(to) + 1);
}

/** Messe du soir du Jeudi saint : forme solennelle, temps de la Passion. */
const HOLY_THURSDAY: TestMassDay = {
  date: '2026-04-02',
  file: 'Tempora/Quad6-4',
  rank: 'Feria Quinta;;Feria privilegiata;;7',
};
/** Mardi de la Passion. */
const PASSION_TUESDAY: TestMassDay = {
  date: '2026-03-24',
  file: 'Tempora/Quad5-2',
  rank: 'Feria tertia;;Feria major;;3.9',
};
const REQUIEM: TestMassDay = { rank: 'Defunctorum ficta;;Duplex;;3', rule: 'Defunctorum' };

describe('messe basse ordinaire', () => {
  it('chaque forme prend ses lignes ; Gloria et Credo suivent le plan', () => {
    const script = readScript({ rule: 'Gloria\nCredo' });
    expect(script).toEqual([
      '&Vidiaquam',
      '# Incipit',
      '!Rubrica incipit',
      'S. Antiphona ficta',
      'S. Psalmus fictus',
      'v. Confessio ficta',
      '# Introitus',
      '&introitus',
      '# Kyrie',
      'S. Clamor fictus',
      '!! Gloria',
      'v. Hymnus fictus',
      '# Oratio',
      '&DominusVobiscum',
      '!Rubrica collectæ',
      '&collect',
      '# Lectio',
      '&lectio',
      '# Graduale',
      '&graduale',
      '# Evangelium',
      'v. Forma lecta',
      '&evangelium',
      '# Credo',
      'v. Symbolum fictum',
      '# Offertorium',
      '!Rubrica offertorii',
      '&offertorium',
      'v. Oblatio ficta',
      'v. Lavabo fictum',
      '&Gloria',
      'S. Orate ficti',
      '_',
      '!!Secreta',
      '&secreta',
      '# Præfatio',
      'V. Sursum ficta',
      '_',
      '&prefatio',
      '_',
      'v. Sanctus fictus',
      '# Canon',
      'v. Te fictum N. et N.',
      '&communicantes',
      'et ficti apostoli',
      '(Rubrica ficta:)',
      'v. Hanc fictam',
      '&hancigitur',
      'quæsumus ficti',
      '!!!VERBA FICTA',
      '!Post verba',
      '# Preparatio Communionis',
      'v. Oratio ficta',
      'v. Agnus primus',
      'v. Agnus secundus',
      'v. Agnus tertius',
      '!Ante pacem',
      'v. Oratio pacis',
      '[kiss-of-peace low-mass]',
      '&Communio_Populi',
      'wait16',
      '# Communio',
      '&communio',
      '# Postcommunio',
      '&postcommunio',
      '# Conclusio',
      'S. Salutatio ficta',
      '&itemissaest',
      'v. Placeat fictum',
      'v. Benedictio ficta',
      'V. Ante ultimum',
      '&Ultimaev',
      '!Post ultimum',
      '# Orationes Leonis XIII',
      'S. Preces fictæ',
      '_',
      'O. Finis fictus',
    ]);
  });

  it('chaque ligne garde son numéro dans l’Ordo', () => {
    const { lines } = composeTestOrdinary({ rule: 'Gloria' }).script;
    for (const line of lines) {
      const source = TEST_ORDO[line.ordoLine - 1]!;
      if (line.kind === 'call') expect(readCallToken(source)).toBe(line.token);
      if (line.kind === 'text' && !line.text.includes('N.')) expect(source).toBe(line.text);
      if (line.kind === 'text')
        expect(line.sources).toEqual([
          {
            domain: 'missa',
            file: 'Ordo/Ordo',
            section: '__preamble',
            variantCondition: '',
            lines: [line.ordoLine, line.ordoLine],
          },
        ]);
    }
  });

  it('Gloria, Credo et dernier Évangile omis par le plan : le titre reste, le paragraphe est sauté', () => {
    const script = readScript({ rule: 'no Gloria\nno Ultima Evangelium' });
    expect(cut(script, '!! Gloria', '# Oratio')).toEqual(['!! Gloria', '[part plan]', '# Oratio']);
    expect(cut(script, '# Credo', '# Offertorium')).toEqual(['# Credo', '[part plan]', '# Offertorium']);
    expect(cut(script, 'v. Benedictio ficta', '# Orationes Leonis XIII')).toEqual([
      'v. Benedictio ficta',
      '[part plan]',
      '# Orationes Leonis XIII',
    ]);
  });

  it('noms du pape et de l’évêque : l’ablatif des réglages, sinon « N. »', () => {
    const settings = {
      popeName: { accusative: 'Fictum', ablative: 'Ficto' },
      bishopName: { accusative: 'Alterum', ablative: 'Altero' },
    };
    expect(readScript()).toContain('v. Te fictum N. et N.');
    expect(readScript({}, settings)).toContain('v. Te fictum Ficto et Altero');
  });
});

describe('messe des défunts', () => {
  it('psaume 42, Gloria Patri du Lavabo, prière et baiser de paix, bénédiction : omis', () => {
    const script = readScript(REQUIEM);
    expect(script.filter((line) => line.startsWith('['))).toEqual([
      '[psalm-42 requiem]',
      '[part plan]',
      '[part plan]',
      '[gloria-patri requiem]',
      '[prayer-for-peace requiem]',
      '[kiss-of-peace requiem]',
      '[blessing requiem]',
    ]);
    expect(script).not.toContain('S. Psalmus fictus');
    expect(script).not.toContain('&Gloria');
  });

  it('les paragraphes « !*D » paraissent, les « !*nD » non ; une seule forme de l’Évangile', () => {
    const script = readScript(REQUIEM);
    expect(script).toContain('!Nota defunctorum');
    expect(script).toContain('v. Agnus defunctorum');
    expect(script).not.toContain('v. Agnus primus');
    expect(cut(script, '# Evangelium', '# Credo')).toEqual([
      '# Evangelium',
      'v. Forma defunctorum',
      '&evangelium',
      '# Credo',
    ]);
  });
});

describe('temps de la Passion', () => {
  it('formulaire du temporal : psaume 42 omis (CR n. 425a)', () => {
    const { lines } = composeTestOrdinary(PASSION_TUESDAY).script;
    const omission = lines.find((line) => line.kind === 'omission');
    expect(omission).toMatchObject({
      hook: 'Introibo',
      omission: { item: 'psalm-42', reason: 'passiontide', codeNumbers: ['425a'] },
    });
  });

  it.each([
    ['Notre-Dame des Sept Douleurs, au temporal chez DO', '2026-03-27', 'Tempora/Quad5-5', 'Septem Dolorum'],
    ['mardi de la quatrième semaine de Carême', '2026-03-17', 'Tempora/Quad4-2', 'Feria tertia'],
    ['fête du sanctoral', '2026-03-24', 'Sancti/03-24', 'S. Ficti'],
    ['Samedi saint, sans « Full text »', '2026-04-04', 'Tempora/Quad6-6', 'Sabbato Sancto'],
  ])('psaume gardé : %s', (_, date, file, title) => {
    const script = readScript({ date, file, rank: `${title};;Duplex I classis;;6` });
    expect(script).toContain('S. Psalmus fictus');
  });
});

describe('forme solennelle, imposée par DO au Jeudi saint', () => {
  it('encensements, forme du diacre, baiser de paix ; prières de Léon XIII omises', () => {
    const script = readScript(HOLY_THURSDAY);
    expect(cut(script, '# Incensatio', '# Introitus')).toEqual([
      '# Incensatio',
      'v. Fumus fictus',
      '# Introitus',
    ]);
    expect(cut(script, '# Evangelium', '# Credo')).toEqual([
      '# Evangelium',
      'D. Forma sollemnis',
      '&evangelium',
      '!Post formam sollemnem',
      '# Credo',
    ]);
    expect(script).toContain('v. Fumus offertorii');
    expect(script).toContain('v. Osculum fictum');
    expect(script.at(-1)).toBe('[part solemn-mass]');
  });

  it('« no Qui Dixisti », « no Pax », « no Benedictio » : omissions de la règle', () => {
    const script = readScript({ ...HOLY_THURSDAY, rule: 'no Qui Dixisti\nno Pax\nno Benedictio' });
    expect(script.filter((line) => line.endsWith('rule]'))).toEqual([
      '[prayer-for-peace rule]',
      '[kiss-of-peace rule]',
      '[blessing rule]',
    ]);
  });

  it('messe des défunts solennelle : seule la forme « !*D » de l’Évangile', () => {
    const script = readScript({
      ...HOLY_THURSDAY,
      rank: 'Defunctorum ficta;;Duplex;;7',
      rule: 'Defunctorum',
    });
    expect(script).toContain('v. Forma defunctorum');
    expect(script).not.toContain('D. Forma sollemnis');
    expect(script).not.toContain('v. Forma lecta');
  });
});

describe('règles « omit »', () => {
  it('« omit Incipit » : saute au titre suivant et avale le crochet « !*S » de l’encensement', () => {
    const script = readScript({ rule: 'omit Incipit' });
    expect(script.slice(0, 4)).toEqual(['&Vidiaquam', '[part rule]', '# Incensatio', 'v. Fumus fictus']);
    const omission = composeTestOrdinary({ rule: 'omit Incipit' }).script.lines.find(
      (line) => line.kind === 'omission',
    );
    expect(omission).toMatchObject({ hook: null, omission: { codeNumbers: ['424'] } });
  });

  it('« omit Graduale » : avale « !*SnD » ; les deux formes de l’Évangile paraissent, comme chez DO', () => {
    const script = readScript({ rule: 'omit Graduale' });
    expect(cut(script, '[part rule]', '# Credo')).toEqual([
      '[part rule]',
      '# Evangelium',
      'D. Forma sollemnis',
      '&evangelium',
      '!Post formam sollemnem',
      '# Evangelium',
      'v. Forma lecta',
      '&evangelium',
      '# Credo',
    ]);
  });

  it('« omit Conclusio » : avale « !*R » ; les prières de Léon XIII paraissent à la messe solennelle', () => {
    const script = readScript({ ...HOLY_THURSDAY, rule: 'omit Conclusio' });
    expect(script).not.toContain('&itemissaest');
    expect(script.slice(-5)).toEqual([
      '[part rule]',
      '# Orationes Leonis XIII',
      'S. Preces fictæ',
      '_',
      'O. Finis fictus',
    ]);
  });

  it('la casse ne compte pas, comme chez DO', () => {
    expect(readScript({ rule: 'OMIT incipit' })).not.toContain('S. Psalmus fictus');
  });

  it('plusieurs titres sur la même ligne ; un titre d’une autre ligne ne compte pas', () => {
    const script = readScript({ rule: 'omit Incipit et Kyrie\nIntroitus' });
    expect(script).not.toContain('S. Clamor fictus');
    expect(script).toContain('# Introitus');
  });

  it('une partie omise en dernier : la lecture s’arrête', () => {
    expect(readScript({ rule: 'omit Orationes Leonis XIII' }).at(-1)).toBe('[part rule]');
  });
});

describe('Évangile, Agnus Dei, Communicantes', () => {
  it('« Passio » : la Passion seule, ni Munda cor ni dialogue', () => {
    const script = readScript({ rule: 'Passio' });
    expect(cut(script, '# Evangelium', '# Credo')).toEqual([
      '# Evangelium',
      '[gospel-dialogue passion-gospel]',
      '&evangelium',
      '# Credo',
    ]);
  });

  it('« Ter miserere » : la dernière ligne de l’Agnus Dei répète celle d’avant', () => {
    const script = readScript({ rule: 'Ter miserere' });
    expect(cut(script, 'v. Oratio ficta', '!Ante pacem')).toEqual([
      'v. Oratio ficta',
      'v. Agnus primus',
      'v. Agnus secundus',
      'v. Agnus secundus',
      '!Ante pacem',
    ]);
  });

  it('« Communicantes » : la section du formulaire remplace l’Ordo jusqu’à la consécration', () => {
    const day = { rule: 'Communicantes', sections: { Communicantes: 'v. Memoria N.p ficta\n(Rubrica)\n' } };
    const { lines } = composeTestOrdinary(day).script;
    const index = lines.findIndex((line) => line.kind === 'text' && line.nature === 'proper');
    expect(lines[index]).toEqual({
      kind: 'text',
      ordoLine: findOrdoLine('&communicantes'),
      text: 'v. Memoria N. ficta\n(Rubrica)',
      nature: 'proper',
      token: '&communicantes',
      sources: [
        {
          domain: 'missa',
          file: 'Sancti/07-07',
          section: 'Communicantes',
          variantCondition: '',
          lines: null,
        },
      ],
    });
    expect(describeLine(lines[index + 1]!)).toBe('!!!VERBA FICTA');
  });

  it('« Communicantes » sans section : dit absent, jamais remplacé', () => {
    expect(readScript({ rule: 'Communicantes' })).toContain('⟦manquant Sancti/07-07:Communicantes⟧');
  });
});

describe('titre du graduel au temps pascal (`translate_label`)', () => {
  const translate = {
    domain: 'missa',
    file: 'Psalterium/Common/Translate',
    section: 'Alleluia',
    text: 'Titulus paschalis',
  } as const;
  const readTitles = (day: TestMassDay) =>
    composeTestOrdinary({ headers: [translate], ...day }).script.lines.flatMap((line) =>
      line.kind === 'title' ? [line.title] : [],
    );

  it('semaines Pasc1 à Pasc5 : le titre de la base', () => {
    const day = { date: '2026-04-21', file: 'Sancti/04-21' };
    expect(readTitles(day)).toContain('Titulus paschalis');
    expect(readTitles(day)).not.toContain('Graduale');
    expect(readTitles({ ...day, headers: [] })).toContain('⟦manquant Psalterium/Common/Translate:Alleluia⟧');
  });

  it.each([
    ['Pasc1', '2026-04-14', true],
    ['Pasc5', '2026-05-12', true],
    ['Pasc6, après l’Ascension', '2026-05-19', false],
  ])('bornes : semaine %s', (_, date, isPaschal) => {
    const titles = readTitles({ date, file: `Sancti/${date.slice(5)}` });
    expect(titles.includes('Titulus paschalis')).toBe(isPaschal);
    expect(titles.includes('Graduale')).toBe(!isPaschal);
  });

  it('« Graduale » hors de ces semaines', () => {
    expect(readTitles({})).toContain('Graduale');
    expect(readTitles({ date: '2026-05-28', file: 'Sancti/05-28' })).toContain('Graduale');
    const easterTuesday = { date: '2026-04-07', file: 'Tempora/Pasc0-2', rank: 'Feria;;Duplex I classis;;7' };
    expect(readTitles(easterTuesday)).toContain('Graduale');
  });
});

describe('Ordo', () => {
  it('sans Ordo dans la base : erreur, pas de messe à moitié', () => {
    const common = ORDINARY_HEADERS.filter((header) => header.file !== 'Ordo/Ordo');
    expect(() => composeTestOrdinary({ common })).toThrow(/Ordo\/Ordo/);
  });

  it('« Full text » : script vide', () => {
    const day = { rule: 'Full text', sections: { Prelude: 'Textus' } };
    expect(composeTestOrdinary(day).script.lines).toEqual([]);
  });

  it('numéro de messe absent du plan : erreur', () => {
    expect(() => composeTestOrdinary({}, {}, 2)).toThrow(RangeError);
  });

  it('chaque crochet de l’Ordo de remplissage est connu, et tous y sont', () => {
    const names = TEST_ORDO.flatMap((line) => /^!\*&(\w+)/.exec(line)?.[1] ?? []);
    expect([...names].sort()).toEqual([...ORDINARY_HOOK_NAMES].sort());
  });

  it('crochet inconnu : ne saute rien, comme chez DO', () => {
    const common = ORDINARY_HEADERS.map((header) =>
      header.file === 'Ordo/Ordo'
        ? { ...header, text: header.text.replace('&CheckPax', '&Ignotum') }
        : header,
    );
    expect(readScript({ common })).toContain('v. Osculum fictum');
  });
});

describe('readCallToken', () => {
  it.each([
    ['&collect', '&collect'],
    ['$Per Dominum.', '$Per Dominum'],
    ['  $Pater noster ~ ', '$Pater noster'],
    ['&#509; fictum', null],
    ['&Alpha; et &Omega;', null],
    ['Textus &collect', null],
    ['', null],
  ])('%s', (line, expected) => {
    expect(readCallToken(line)).toBe(expected);
  });
});
