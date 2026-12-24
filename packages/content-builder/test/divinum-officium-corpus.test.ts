// Lecture des fichiers de Divinum Officium sur une mini-arborescence jetable, sans réseau.
// Les textes sont des phrases factices.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { PREAMBLE_SECTION_NAME } from '@vigilia/content-schema';
import { processConditionalLines } from '@vigilia/liturgy-engine';
import { DivinumOfficiumCorpus, parseSections } from '../src/divinum-officium-corpus.ts';
import { removeTemporaryRepository, writeRepositoryFile } from './git-repository.ts';

let webRoot = '';
let corpus: DivinumOfficiumCorpus;

function writeLatinFile(domain: string, file: string, lines: string[]): void {
  writeRepositoryFile(webRoot, `${domain}/Latin/${file}.txt`, `${lines.join('\n')}\n`);
}

function resolveText(domain: string, file: string, sectionName: string): string {
  const section = corpus.listSections(domain, file).find((candidate) => candidate.name === sectionName);
  if (!section) throw new Error(`Section absente : ${sectionName}`);
  return corpus.resolveSection(domain, file, section).text;
}

beforeEach(() => {
  webRoot = mkdtempSync(join(tmpdir(), 'vigilia-corpus-'));
  writeLatinFile('missa', 'Commune/C1', [
    '[Oratio]',
    'Oratio communis exempli.',
    '',
    '[Lectio]',
    'Linea prima.',
    'Linea secunda.',
    'Linea tertia.',
  ]);
  writeLatinFile('missa', 'Sancti/10-07', [
    '[Officium]',
    'Festum exempli',
    '',
    '[Rank]',
    'Titulus;;Duplex;;5',
    '',
    '[Introitus]',
    'Verba introitus.',
    '',
    '[Oratio]',
    '@Commune/C1',
    '',
    '[Secreta]',
    '@Commune/C1:Oratio:s/communis/propria/',
    '',
    '[Lectio]',
    '@Commune/C1::2',
    '',
    '[Postcommunio]',
    '@Commune/C9:Oratio',
    '',
    '[Graduale] (tempore paschali)',
    'Versus paschalis.',
    '',
    '[Tractus] (rubrica 1570)',
    'Versus antiquus.',
  ]);
  writeLatinFile('missa', 'Sancti/10-08', ['@Sancti/10-07', '', '[Introitus]', 'Verba propria.']);
  corpus = new DivinumOfficiumCorpus(webRoot, 'Latin');
});

afterEach(() => removeTemporaryRepository(webRoot));

describe('parseSections', () => {
  test('fichier sans en-tête : seul le préambule, nommé __preamble', () => {
    const sections = parseSections('\uFEFFVersus primus.\nVersus secundus.\n\n');
    expect(sections).toEqual([
      {
        name: PREAMBLE_SECTION_NAME,
        variantCondition: '',
        lines: ['Versus primus.', 'Versus secundus.'],
        isDayDependent: false,
      },
    ]);
  });

  test('variante gardée si sa condition dépend du jour, section écartée si fausse pour 1960', () => {
    const names = parseSections(
      '[Oratio]\nA\n[Oratio] (tempore paschali)\nB\n[Tractus] (rubrica 1570)\nC\n',
    ).map((section) => [section.name, section.variantCondition]);
    expect(names).toEqual([
      [PREAMBLE_SECTION_NAME, ''],
      ['Oratio', ''],
      ['Oratio', 'tempore paschali'],
    ]);
  });

  test('une section vraie pour 1960 remplace la précédente', () => {
    const sections = parseSections('[Oratio]\nA\n[Oratio] (rubrica 196)\nB\n');
    expect(sections.filter((section) => section.name === 'Oratio').map((section) => section.lines)).toEqual([
      ['B'],
    ]);
  });
});

describe('DivinumOfficiumCorpus', () => {
  test('fichier sans en-tête : aucune section listée, le préambule reste lisible', () => {
    writeLatinFile('horas', 'Psalterium/Psalmi/Psalm1', ['Versus primus.', 'Versus secundus.']);
    expect(corpus.listSections('horas', 'Psalterium/Psalmi/Psalm1')).toEqual([]);
    const preamble = corpus
      .readFile('horas', 'Psalterium/Psalmi/Psalm1')
      ?.find((section) => section.name === PREAMBLE_SECTION_NAME);
    expect(preamble?.lines).toEqual(['Versus primus.', 'Versus secundus.']);
  });

  test('fichier hors du dossier de langue : texte brut, conditions de 1960 comprises', () => {
    const lines = [
      '#Prima pars ',
      '$linea antiqua',
      '(sed rubrica 196 omittitur)',
      '',
      '(rubrica 1570) $linea falsa',
      '@Commune/C1:Oratio',
    ];
    writeRepositoryFile(webRoot, 'horas/Ordinarium/Exemplum.txt', `\uFEFF${lines.join('\r\n')}\r\n\r\n`);
    writeLatinFile('horas', 'Ordinarium/Exemplum', ['Alius textus, in directorio linguæ.']);

    // Ni conditions tranchées, ni renvoi développé ; l'espace de fin d'une ligne intérieure reste.
    expect(corpus.readLanguageIndependentFile('horas', 'Ordinarium/Exemplum')).toEqual({
      text: lines.join('\n'),
      isDayDependent: true,
    });
    // La lecture ordinaire d'un fichier sans en-tête, elle, tranche ce que 1960 suffit à trancher.
    expect(parseSections(lines.join('\n'))[0]?.lines).toEqual(['', '@Commune/C1:Oratio']);
  });

  test('fichier hors du dossier de langue sans condition : fixe ; avec un en-tête de section : refusé', () => {
    writeRepositoryFile(
      webRoot,
      'horas/Ordinarium/Fixum.txt',
      '#Prima pars\n(verba inter uncos) non sunt.\n',
    );
    writeRepositoryFile(webRoot, 'horas/Ordinarium/Sectio.txt', '#Prima pars\n[Oratio]\nVerba exempli.\n');
    writeRepositoryFile(webRoot, 'horas/Ordinarium/Planum.txt', '#Prima pars\n$linea\n');

    expect(corpus.readLanguageIndependentFile('horas', 'Ordinarium/Planum')).toEqual({
      text: '#Prima pars\n$linea',
      isDayDependent: false,
    });
    // Une parenthèse en tête de ligne est une condition pour Divinum Officium, quoi qu'elle dise.
    expect(corpus.readLanguageIndependentFile('horas', 'Ordinarium/Fixum').isDayDependent).toBe(true);
    expect(() => corpus.readLanguageIndependentFile('horas', 'Ordinarium/Sectio')).toThrow(
      /^horas\/Ordinarium\/Sectio : en-tête de section « \[Oratio\] » dans un fichier hors langue/,
    );
  });

  test('le titre de [Officium] remplace le premier champ de [Rank]', () => {
    expect(resolveText('missa', 'Sancti/10-07', 'Rank')).toBe('Festum exempli;;Duplex;;5');
  });

  test('renvoi @Fichier : même section dans le fichier visé', () => {
    expect(resolveText('missa', 'Sancti/10-07', 'Oratio')).toBe('Oratio communis exempli.');
  });

  test('renvoi avec substitution s/…/…/', () => {
    expect(resolveText('missa', 'Sancti/10-07', 'Secreta')).toBe('Oratio propria exempli.');
  });

  test('renvoi avec sélection de lignes', () => {
    expect(resolveText('missa', 'Sancti/10-07', 'Lectio')).toBe('Linea secunda.');
  });

  test('renvoi introuvable : marque « ⟦manquant », noté dans missingReferences', () => {
    expect(resolveText('missa', 'Sancti/10-07', 'Postcommunio')).toBe('⟦manquant Commune/C9:Oratio⟧');
    expect([...corpus.missingReferences]).toEqual(['missa/Sancti/10-07 [Postcommunio] -> Commune/C9:Oratio']);
  });

  test('variante qui dépend du jour gardée, section fausse pour 1960 écartée', () => {
    const sections = corpus.listSections('missa', 'Sancti/10-07');
    const gradual = sections.find((section) => section.name === 'Graduale');
    expect(gradual?.variantCondition).toBe('tempore paschali');
    expect(sections.some((section) => section.name === 'Tractus')).toBe(false);
  });

  test('héritage @Parent : sections du parent, sauf celles du fichier', () => {
    const names = corpus.listSections('missa', 'Sancti/10-08').map((section) => section.name);
    expect(names).toEqual([
      'Introitus',
      'Officium',
      'Rank',
      'Oratio',
      'Secreta',
      'Lectio',
      'Postcommunio',
      'Graduale',
    ]);
    expect(resolveText('missa', 'Sancti/10-08', 'Introitus')).toBe('Verba propria.');
    expect(resolveText('missa', 'Sancti/10-08', 'Oratio')).toBe('Oratio communis exempli.');
  });

  test('un renvoi vers une variante dépendant du jour est gardé, ancré, et rend le texte dépendant du jour', () => {
    writeLatinFile('missa', 'Sancti/10-09', ['[Graduale]', '@Sancti/10-07', 'Linea addita.']);
    const section = corpus.listSections('missa', 'Sancti/10-09')[0]!;
    expect(corpus.resolveSection('missa', 'Sancti/10-09', section)).toEqual({
      text: '@Sancti/10-07:Graduale\nLinea addita.',
      isDayDependent: true,
    });
  });

  test('un renvoi vers une section à plusieurs variantes est gardé : la première ne suffit pas', () => {
    writeLatinFile('missa', 'Commune/C5', [
      '[Offertorium]',
      'Offertorium commune, allelúja.',
      '',
      '[Offertorium] (tempore post Septuagesimam)',
      'Offertorium commune.',
    ]);
    writeLatinFile('missa', 'Sancti/10-12', ['[Offertorium]', '@Commune/C5::s/commune/proprium/']);
    const section = corpus.listSections('missa', 'Sancti/10-12')[0]!;
    expect(corpus.resolveSection('missa', 'Sancti/10-12', section)).toEqual({
      text: '@Commune/C5:Offertorium::s/commune/proprium/',
      isDayDependent: true,
    });
  });

  test('une section à lignes conditionnelles garde ses renvois, ancrés, sans les développer', () => {
    // Comme horas/Commune/C10 [Versum 1] : Divinum Officium tranche les conditions avant les renvois.
    writeLatinFile('horas', 'Commune/C6', ['[Versum 2]', 'V. Versus primus.', 'R. Responsum primum.']);
    writeLatinFile('horas', 'Commune/C10', [
      '[Versum 1]',
      '@Commune/C6:Versum 2',
      '(sed commune C6)',
      '@:Versum 2',
      '',
      '[Versum 2]',
      'V. Versus alter.',
      'R. Responsum alterum.',
      '',
      '[Versum 3]',
      '@Commune/C9',
      '(sed commune C6)',
      'V. Versus tertius.',
    ]);
    const sections = corpus.listSections('horas', 'Commune/C10');
    const resolve = (name: string) =>
      corpus.resolveSection(
        'horas',
        'Commune/C10',
        sections.find((section) => section.name === name)!,
      );
    expect(resolve('Versum 1')).toEqual({
      text: '@Commune/C6:Versum 2\n(sed commune C6)\n@Commune/C10:Versum 2',
      isDayDependent: true,
    });
    expect(resolve('Versum 3').text).toBe(
      '⟦manquant Commune/C9:Versum 3⟧\n(sed commune C6)\nV. Versus tertius.',
    );
    expect([...corpus.missingReferences]).toEqual(['horas/Commune/C10 [Versum 3] -> Commune/C9:Versum 3']);
  });

  test('un renvoi vers une section à lignes conditionnelles est gardé', () => {
    writeLatinFile('horas', 'Commune/C7', [
      '[Capitulum]',
      'Capitulum.',
      '(sed tempore paschali)',
      'Capitulum paschale.',
    ]);
    writeLatinFile('horas', 'Sancti/10-13', ['[Capitulum]', '@Commune/C7']);
    const section = corpus.listSections('horas', 'Sancti/10-13')[0]!;
    expect(corpus.resolveSection('horas', 'Sancti/10-13', section)).toEqual({
      text: '@Commune/C7:Capitulum',
      isDayDependent: true,
    });
  });

  test('une substitution qui ôte le saut de ligne final colle la ligne suivante, comme Perl', () => {
    writeLatinFile('missa', 'Sancti/10-10', [
      '[Lectio]',
      '@Commune/C1:Lectio:s/\\nLinea tertia.*/ /s',
      'Linea addita.',
      '',
      '[Oratio]',
      '@Commune/C1:Lectio:1-2 s/\\n$//',
      '@Commune/C1:Oratio',
    ]);
    expect(resolveText('missa', 'Sancti/10-10', 'Lectio')).toBe('Linea prima.\nLinea secunda. Linea addita.');
    expect(resolveText('missa', 'Sancti/10-10', 'Oratio')).toBe(
      'Linea prima.\nLinea secunda.Oratio communis exempli.',
    );
  });

  test('les espaces de fin de ligne d’un texte inclus restent, sauf en fin de texte', () => {
    writeLatinFile('missa', 'Commune/C2', ['[Oratio]', 'Oratio cum spatio.  ']);
    writeLatinFile('missa', 'Sancti/10-11', ['[Oratio]', '@Commune/C2', 'Linea addita.', '@Commune/C2']);
    expect(resolveText('missa', 'Sancti/10-11', 'Oratio')).toBe(
      'Oratio cum spatio.  \nLinea addita.\nOratio cum spatio.',
    );
  });
});

describe('section gardée brute : renvoi vers un fichier hors de la base (storedFiles)', () => {
  beforeEach(() => {
    // Comme horas/Sancti/01-06 [Ant Matutinum] : SanctiM/ n'est pas dans les dossiers lus.
    writeLatinFile('horas', 'SanctiM/01-06', [
      '[AntMatutinumM]',
      'Antiphona prima propria.',
      'Antiphona secunda propria.',
      '',
      '[Responsory2]',
      'R. Responsorium alterum.',
      '* Pars altera.',
      '@Commune/C99:Oratio',
      '',
      '[Responsory3]',
      'R. Responsorium tertium.',
      '(sed feria 7)',
      'R. Responsorium sabbati.',
      '',
      '[Separator]',
      '_',
      '',
      '[Vacua]',
    ]);
    writeLatinFile('horas', 'Sancti/01-06', [
      '[Ant Matutinum]',
      'Antiphona communis.',
      '@SanctiM/01-06:AntMatutinumM:2',
      '(sed die Epiphaniæ dicitur)',
      'Antiphona festi.',
      '',
      '[Ant Laudes]',
      'Antiphona prima.',
      '@SanctiM/01-06:Separator',
      'Antiphona secunda.',
      '(sed feria 2 hic versus omittitur)',
      'Antiphona tertia.',
      '',
      '[Ant Vesperas]',
      'Antiphona prima.',
      '@SanctiM/01-06:Vacua',
      'Antiphona secunda.',
      '(sed feria 2 hic versus omittitur)',
      'Antiphona tertia.',
      '',
      '[Responsory2]',
      '@SanctiM/01-06:Responsory2',
      '(sed feria 7)',
      '@SanctiM/01-06:Responsory3:1',
      '(sed rubrica 1960)',
      '@Sancti/01-06:Ant Matutinum',
    ]);
    corpus = new DivinumOfficiumCorpus(webRoot, 'Latin', new Set(['horas/Sancti/01-06']));
  });

  const resolveNamed = (sectionName: string) =>
    corpus.resolveSection(
      'horas',
      'Sancti/01-06',
      corpus.listSections('horas', 'Sancti/01-06').find((section) => section.name === sectionName)!,
    );

  test('cible hors de la base, une ligne fixe : développée, comme en phase 0', () => {
    expect(resolveNamed('Ant Matutinum')).toEqual({
      text: 'Antiphona communis.\nAntiphona secunda propria.\n(sed die Epiphaniæ dicitur)\nAntiphona festi.',
      isDayDependent: true,
    });
  });

  test('cible hors de la base à plusieurs lignes ou dépendant du jour : renvoi gardé, essai sans trace', () => {
    expect(resolveNamed('Responsory2')).toEqual({
      text: [
        '@SanctiM/01-06:Responsory2',
        '(sed feria 7)',
        '@SanctiM/01-06:Responsory3:1',
        '(sed rubrica 1960)',
        '@Sancti/01-06:Ant Matutinum',
      ].join('\n'),
      isDayDependent: true,
    });
    // L'essai de développement de [Responsory2] a lu un renvoi introuvable : rien n'en reste.
    expect([...corpus.missingReferences]).toEqual([]);
  });

  test('cible hors de la base, une ligne vide pour Perl (« _ » ou rien) : renvoi gardé, portée inchangée', () => {
    for (const [sectionName, target] of [
      ['Ant Laudes', 'Separator'],
      ['Ant Vesperas', 'Vacua'],
    ] as const) {
      const lines = [
        'Antiphona prima.',
        `@SanctiM/01-06:${target}`,
        'Antiphona secunda.',
        '(sed feria 2 hic versus omittitur)',
        'Antiphona tertia.',
      ];
      expect(resolveNamed(sectionName)).toEqual({ text: lines.join('\n'), isDayDependent: true });
      // Comme Perl (setupstring, feria 2) : le bloc ôté remonte au-delà du renvoi, qui n'est pas vide.
      // Développé en « _ », il aurait arrêté le bloc et laissé « Antiphona prima. ».
      expect(processConditionalLines(lines, { subjects: { feria: '2' } }).lines).toEqual([
        'Antiphona tertia.',
      ]);
    }
  });

  test('cible dans la base : renvoi gardé, ancré', () => {
    corpus = new DivinumOfficiumCorpus(
      webRoot,
      'Latin',
      new Set(['horas/Sancti/01-06', 'horas/SanctiM/01-06']),
    );
    expect(resolveNamed('Ant Matutinum').text).toBe(
      'Antiphona communis.\n@SanctiM/01-06:AntMatutinumM:2\n(sed die Epiphaniæ dicitur)\nAntiphona festi.',
    );
  });
});

describe('renvoi vers « Octava » résolu à l’affichage par getrefs (sections [Commemoratio…])', () => {
  beforeEach(() => {
    writeLatinFile('horas', 'Sancti/12-26', [
      '[Octava 1]',
      'Commemoratio octavæ ad primas vesperas.',
      '',
      '[Octava 3]',
      'Commemoratio octavæ ad secundas vesperas.',
    ]);
    writeLatinFile('horas', 'Sancti/12-27', ['[Oratio]', 'Oratio exempli.']);
    // Comme horas/Tempora/Bavaria/Passaviensis/Nat29.
    writeLatinFile('horas', 'Tempora/Nat29', [
      '[Commemoratio 2]',
      '@Sancti/12-26:Octava',
      '',
      '[Commemoratio 3]',
      '@Sancti/12-26:Octava',
      '(sed feria 7)',
      'Commemoratio sabbati.',
      '',
      '[Commemoratio]',
      '@Sancti/12-27:Octava',
      '',
      '[Oratio]',
      '@Sancti/12-26:Octava',
      '',
      '[Commemoratio 4]',
      '@:Octava',
      '',
      '[Octava 2]',
      'Commemoratio octavæ propria.',
    ]);
    // Avant toute lecture : le corpus garde en cache l'absence d'un fichier.
    writeLatinFile('missa', 'Tempora/Nat29', ['[Commemoratio 2]', '@Sancti/12-26:Octava']);
  });

  const resolveNamed = (domain: string, sectionName: string) =>
    corpus.resolveSection(
      domain,
      'Tempora/Nat29',
      corpus.listSections(domain, 'Tempora/Nat29').find((section) => section.name === sectionName)!,
    );

  test('section [Commemoratio…], fichier visé avec [Octava 1] et [Octava 3] : renvoi gardé, sans marque', () => {
    expect(resolveNamed('horas', 'Commemoratio 2')).toEqual({
      text: '@Sancti/12-26:Octava',
      isDayDependent: true,
    });
    expect(resolveNamed('horas', 'Commemoratio 3')).toEqual({
      text: '@Sancti/12-26:Octava\n(sed feria 7)\nCommemoratio sabbati.',
      isDayDependent: true,
    });
    expect([...corpus.missingReferences]).toEqual([]);
  });

  test('renvoi relatif « @:Octava » : gardé, ancré au fichier de la section, sans marque', () => {
    // setupstring_parse_file l'ancre en « @Tempora/Nat29:Octava » avant que getrefs le lise.
    expect(resolveNamed('horas', 'Commemoratio 4')).toEqual({
      text: '@Tempora/Nat29:Octava',
      isDayDependent: true,
    });
    expect([...corpus.missingReferences]).toEqual([]);
  });

  test('hors de ce cas, marque « ⟦manquant » : autre section, fichier sans « Octava N », messe', () => {
    expect(resolveNamed('horas', 'Oratio').text).toBe('⟦manquant Sancti/12-26:Octava⟧');
    expect(resolveNamed('horas', 'Commemoratio').text).toBe('⟦manquant Sancti/12-27:Octava⟧');
    expect(resolveNamed('missa', 'Commemoratio 2').text).toBe('⟦manquant Sancti/12-26:Octava⟧');
    expect([...corpus.missingReferences]).toEqual([
      'horas/Tempora/Nat29 [Oratio] -> Sancti/12-26:Octava',
      'horas/Tempora/Nat29 [Commemoratio] -> Sancti/12-27:Octava',
      'missa/Tempora/Nat29 [Commemoratio 2] -> Sancti/12-26:Octava',
    ]);
  });
});

describe('renvoi « …:Oratio » d’une section [Commemoratio…] construit à l’affichage par getrefs', () => {
  beforeEach(() => {
    writeLatinFile('horas', 'Tempora/Epi1-0a', ['[Oratio]', 'Oratio exempli.', '$Per Dominum']);
    // Comme horas/Tempora/Epi1-0 [Commemoratio] et horas/Sancti/09-11bmv [Commemoratio 2].
    writeLatinFile('horas', 'Tempora/Epi1-0', [
      '[Commemoratio]',
      '!Commemoratio exempli',
      '@Tempora/Epi1-0a:Oratio:s/exempli/alia/',
      '',
      '[Commemoratio 2]',
      '@Tempora/Epi1-0a:Oratio proper',
      '(sed feria 7)',
      'Commemoratio sabbati.',
      '',
      '[Commemoratio 3]',
      '@Tempora/Epi9-9:Oratio',
      '',
      '[Commemoratio 4]',
      '@Tempora/Epi1-0a:Commemoratio',
      '',
      '[Commemoratio 5]',
      '!Commemoratio relativa',
      '@:Oratio',
      '',
      '[Oratio]',
      '@Tempora/Epi1-0a:Oratio:s/exempli/alia/',
    ]);
    // Avant toute lecture : le corpus garde en cache l'absence d'un fichier.
    writeLatinFile('missa', 'Tempora/Epi1-0', ['[Commemoratio]', '@Tempora/Epi1-0a:Oratio']);
  });

  const resolveNamed = (domain: string, sectionName: string) =>
    corpus.resolveSection(
      domain,
      'Tempora/Epi1-0',
      corpus.listSections(domain, 'Tempora/Epi1-0').find((section) => section.name === sectionName)!,
    );

  test('office, section [Commemoratio…] : renvoi gardé tel quel, sans marque, texte dépendant du jour', () => {
    expect(resolveNamed('horas', 'Commemoratio')).toEqual({
      text: '!Commemoratio exempli\n@Tempora/Epi1-0a:Oratio:s/exempli/alia/',
      isDayDependent: true,
    });
    // « Oratio proper » : getrefs ne cherche pas cette section ; le fichier visé suffit.
    expect(resolveNamed('horas', 'Commemoratio 2')).toEqual({
      text: '@Tempora/Epi1-0a:Oratio proper\n(sed feria 7)\nCommemoratio sabbati.',
      isDayDependent: true,
    });
    expect([...corpus.missingReferences]).toEqual([]);
  });

  test('renvoi relatif « @:Oratio » : gardé, ancré au fichier de la section, comme « @Fichier:Oratio »', () => {
    // setupstring_parse_file l'ancre en « @Tempora/Epi1-0:Oratio » avant que getrefs le lise.
    expect(resolveNamed('horas', 'Commemoratio 5')).toEqual({
      text: '!Commemoratio relativa\n@Tempora/Epi1-0:Oratio',
      isDayDependent: true,
    });
    expect([...corpus.missingReferences]).toEqual([]);
  });

  test('hors de ce cas : fichier visé absent, objet « Commemoratio », autre section, messe', () => {
    expect(resolveNamed('horas', 'Commemoratio 3').text).toBe('⟦manquant Tempora/Epi9-9:Oratio⟧');
    expect(resolveNamed('horas', 'Commemoratio 4').text).toBe('⟦manquant Tempora/Epi1-0a:Commemoratio⟧');
    expect(resolveNamed('horas', 'Oratio')).toEqual({
      text: 'Oratio alia.\n$Per Dominum',
      isDayDependent: false,
    });
    expect(resolveNamed('missa', 'Commemoratio')).toEqual({
      text: 'Oratio exempli.\n$Per Dominum',
      isDayDependent: false,
    });
  });
});

describe('commun pascal (C1, C2, C3 → C1p, C2p, C3p dans l’office)', () => {
  beforeEach(() => {
    writeLatinFile('horas', 'Commune/C3', [
      '[Ant 2]',
      'Antiphona communis.',
      '',
      '[Ant 3]',
      'Antiphona tertia.',
    ]);
    // Comme les vrais fichiers pascals : héritage du commun (« @Commune/C3 »), puis sections propres.
    writeLatinFile('horas', 'Commune/C3p', ['@Commune/C3', '', '[Ant 2]', 'Antiphona paschalis, allelúja.']);
  });

  const resolveFirst = (domain: string, file: string) =>
    corpus.resolveSection(domain, file, corpus.listSections(domain, file)[0]!);

  test('office : texte pascal différent, renvoi gardé et dépendant du jour', () => {
    writeLatinFile('horas', 'Sancti/06-09', ['[Ant 2]', '@Commune/C3']);
    expect(resolveFirst('horas', 'Sancti/06-09')).toEqual({
      text: '@Commune/C3:Ant 2',
      isDayDependent: true,
    });
  });

  test('office : même texte dans le fichier pascal, renvoi développé', () => {
    writeLatinFile('horas', 'Sancti/06-10', ['[Ant 3]', '@Commune/C3']);
    expect(resolveFirst('horas', 'Sancti/06-10')).toEqual({
      text: 'Antiphona tertia.',
      isDayDependent: false,
    });
  });

  test('office : section absente du fichier pascal, renvoi gardé (Divinum Officium la dirait manquante)', () => {
    writeLatinFile('horas', 'Commune/C2', ['[Invit]', 'Invitatorium commune.']);
    writeLatinFile('horas', 'Sancti/08-03', ['[Invit]', '@Commune/C2']);
    expect(resolveFirst('horas', 'Sancti/08-03')).toEqual({
      text: '@Commune/C2:Invit',
      isDayDependent: true,
    });
  });

  test('pas de commun pascal : messe, fichier qui contient « C3 », oraison', () => {
    writeLatinFile('missa', 'Sancti/06-09', ['[Ant 2]', '@Commune/C3']);
    writeLatinFile('horas', 'Commune/C3a', ['[Ant 2]', '@Commune/C3']);
    writeLatinFile('horas', 'Commune/C3', [
      '[Oratio]',
      'Oratio communis.',
      '',
      '[Ant 2]',
      'Antiphona communis.',
    ]);
    writeLatinFile('horas', 'Commune/C3p', [
      '[Oratio]',
      'Oratio paschalis.',
      '',
      '[Ant 2]',
      'Antiphona paschalis.',
    ]);
    writeLatinFile('horas', 'Sancti/06-11', ['[Oratio]', '@Commune/C3']);
    expect(resolveFirst('missa', 'Sancti/06-09').text).toBe('Antiphona communis.');
    expect(resolveFirst('horas', 'Commune/C3a').text).toBe('Antiphona communis.');
    expect(resolveFirst('horas', 'Sancti/06-11')).toEqual({
      text: 'Oratio communis.',
      isDayDependent: false,
    });
  });
});

describe('renvoi de domaine : texte de l’office que la messe lit, cible différente pour la messe', () => {
  beforeEach(() => {
    // Comme Sancti/01-01 : même oraison dans les deux domaines, accents différents.
    writeLatinFile('horas', 'Sancti/01-01', [
      '[Oratio]',
      'Oratio officii.',
      '',
      '[Secreta]',
      'Secreta communis.',
      '',
      '[Ant 3]',
      'Antiphona officii.',
    ]);
    writeLatinFile('missa', 'Sancti/01-01', [
      '[Oratio]',
      'Oratio missae.',
      '',
      '[Secreta]',
      'Secreta communis.',
    ]);
  });

  const resolveNamed = (domain: string, file: string, name: string) =>
    corpus.resolveSection(
      domain,
      file,
      corpus.listSections(domain, file).find((section) => section.name === name)!,
    );

  test('commun de l’office (comme C10b) : renvoi gardé, ancré, dépendant du contexte, noté', () => {
    writeLatinFile('horas', 'Commune/C10b', ['[Oratio]', '@Sancti/01-01']);
    expect(resolveNamed('horas', 'Commune/C10b', 'Oratio')).toEqual({
      text: '@Sancti/01-01:Oratio',
      isDayDependent: true,
    });
    expect([...corpus.domainReferences]).toEqual(['horas/Commune/C10b [Oratio] -> Sancti/01-01:Oratio']);
  });

  test('fichier de l’office absent de la messe (comme Sancti/07-16sab) : même règle', () => {
    writeLatinFile('horas', 'Sancti/07-16sab', ['[Oratio]', '@Sancti/01-01']);
    expect(resolveNamed('horas', 'Sancti/07-16sab', 'Oratio').text).toBe('@Sancti/01-01:Oratio');
  });

  test('même texte dans les deux domaines, ou section absente de la messe : renvoi développé', () => {
    writeLatinFile('horas', 'Commune/C10c', [
      '[Secreta]',
      '@Sancti/01-01',
      '',
      '[Ant 1]',
      '@Sancti/01-01:Ant 3',
    ]);
    expect(resolveNamed('horas', 'Commune/C10c', 'Secreta')).toEqual({
      text: 'Secreta communis.',
      isDayDependent: false,
    });
    expect(resolveNamed('horas', 'Commune/C10c', 'Ant 1').text).toBe('Antiphona officii.');
    expect([...corpus.domainReferences]).toEqual([]);
  });

  test('texte de l’office que la messe ne lit pas, texte de la messe : chacun dans son domaine', () => {
    // missa/Sancti/10-07 existe (fixture commune) : la messe ne lit pas horas/Sancti/10-07.
    writeLatinFile('horas', 'Sancti/10-07', ['[Oratio]', '@Sancti/01-01']);
    writeLatinFile('missa', 'Sancti/10-20', ['[Oratio]', '@Sancti/01-01']);
    expect(resolveNamed('horas', 'Sancti/10-07', 'Oratio').text).toBe('Oratio officii.');
    expect(resolveNamed('missa', 'Sancti/10-20', 'Oratio').text).toBe('Oratio missae.');
    expect([...corpus.domainReferences]).toEqual([]);
  });

  test('renvoi imbriqué : gardé au niveau où la cible diffère, noté à cet endroit', () => {
    writeLatinFile('horas', 'Commune/C10b', ['[Oratio]', '@Sancti/01-01']);
    writeLatinFile('horas', 'Commune/C12', [
      '[Minor final]',
      '#Oratio',
      '@Commune/C10b:Oratio',
      '#Conclusio',
    ]);
    expect(resolveNamed('horas', 'Commune/C12', 'Minor final')).toEqual({
      text: '#Oratio\n@Sancti/01-01:Oratio\n#Conclusio',
      isDayDependent: true,
    });
    expect([...corpus.domainReferences]).toEqual(['horas/Commune/C10b [Oratio] -> Sancti/01-01:Oratio']);
  });

  test('cible de la messe dépendant du jour, cible de l’office fixe au même texte : renvoi gardé, noté', () => {
    // Premières variantes identiques : seule la nature de la cible de la messe distingue les domaines.
    writeLatinFile('horas', 'Sancti/01-02', ['[Oratio]', 'Oratio communis.']);
    writeLatinFile('missa', 'Sancti/01-02', [
      '[Oratio]',
      'Oratio communis.',
      '(sed tempore paschali)',
      'Oratio paschalis.',
    ]);
    writeLatinFile('horas', 'Sancti/01-03', ['[Oratio]', 'Oratio communis.']);
    writeLatinFile('missa', 'Sancti/01-03', [
      '[Oratio]',
      'Oratio communis.',
      '',
      '[Oratio] (tempore paschali)',
      'Oratio paschalis.',
    ]);
    writeLatinFile('horas', 'Commune/C10b', [
      '[Oratio]',
      '@Sancti/01-02',
      '',
      '[Secreta]',
      '@Sancti/01-03:Oratio',
    ]);
    expect(resolveNamed('horas', 'Commune/C10b', 'Oratio')).toEqual({
      text: '@Sancti/01-02:Oratio',
      isDayDependent: true,
    });
    expect(resolveNamed('horas', 'Commune/C10b', 'Secreta')).toEqual({
      text: '@Sancti/01-03:Oratio',
      isDayDependent: true,
    });
    expect([...corpus.domainReferences]).toEqual([
      'horas/Commune/C10b [Oratio] -> Sancti/01-02:Oratio',
      'horas/Commune/C10b [Secreta] -> Sancti/01-03:Oratio',
    ]);
  });

  test('même texte développé, mais une cible imbriquée dépend du jour d’un seul côté : renvoi gardé', () => {
    // Office : « Textus. » collé (substitution qui ôte le saut de ligne) au renvoi gardé vers une
    // section à variantes. Messe : la même ligne, écrite en clair, fixe.
    writeLatinFile('horas', 'Sancti/01-04', [
      '[Oratio]',
      '@Sancti/01-06:Oratio:s/\\n$//',
      '@Sancti/01-05:Oratio',
    ]);
    writeLatinFile('horas', 'Sancti/01-05', [
      '[Oratio]',
      'Oratio.',
      '',
      '[Oratio] (tempore paschali)',
      'Oratio paschalis.',
    ]);
    writeLatinFile('horas', 'Sancti/01-06', ['[Oratio]', 'Textus.']);
    writeLatinFile('missa', 'Sancti/01-04', ['[Oratio]', 'Textus.@Sancti/01-05:Oratio']);
    writeLatinFile('horas', 'Commune/C10b', ['[Oratio]', '@Sancti/01-04']);
    expect(resolveNamed('horas', 'Commune/C10b', 'Oratio')).toEqual({
      text: '@Sancti/01-04:Oratio',
      isDayDependent: true,
    });
    expect([...corpus.domainReferences]).toEqual(['horas/Commune/C10b [Oratio] -> Sancti/01-04:Oratio']);
  });
});

describe('héritage de domaine : section héritée d’un fichier de l’office que la messe lit', () => {
  beforeEach(() => {
    // Comme Sancti/Urbis/05-03 (« @Sancti/05-03 », absent de la messe) : la messe lit le parent dans
    // missa, l'office dans horas.
    writeLatinFile('horas', 'Sancti/05-03', [
      '[Rule]',
      'Regula communis.',
      '',
      '[Oratio]',
      'Oratio officii.',
      '',
      '[Ant 1]',
      'Antiphona officii.',
      '',
      '[Secreta]',
      '@Commune/C5:Secreta',
    ]);
    writeLatinFile('missa', 'Sancti/05-03', [
      '[Rule]',
      'Regula communis.',
      '',
      '[Oratio]',
      'Oratio missae.',
      '',
      '[Introitus]',
      'Introitus missae.',
      '',
      '[Secreta]',
      'Secreta communis.',
    ]);
    writeLatinFile('horas', 'Commune/C5', ['[Secreta]', 'Secreta communis.']);
    writeLatinFile('horas', 'Sancti/Urbis/05-03', ['@Sancti/05-03', '', '[Lectio8]', 'Lectio propria.']);
  });

  const resolveNamed = (file: string, name: string) =>
    corpus.resolveSection(
      'horas',
      file,
      corpus.listSections('horas', file).find((section) => section.name === name)!,
    );

  test('autre texte pour la messe : renvoi « @Parent:Section » gardé, dépendant du contexte, noté', () => {
    expect(resolveNamed('Sancti/Urbis/05-03', 'Oratio')).toEqual({
      text: '@Sancti/05-03:Oratio',
      isDayDependent: true,
    });
    expect([...corpus.domainReferences]).toEqual([
      'horas/Sancti/Urbis/05-03 [Oratio] -> Sancti/05-03:Oratio',
    ]);
  });

  test('même texte, section propre, section que seul l’office hérite : texte de l’office', () => {
    expect(resolveNamed('Sancti/Urbis/05-03', 'Rule')).toEqual({
      text: 'Regula communis.',
      isDayDependent: false,
    });
    // Lignes différentes (renvoi d'un côté, texte écrit de l'autre), même texte résolu.
    expect(resolveNamed('Sancti/Urbis/05-03', 'Secreta')).toEqual({
      text: 'Secreta communis.',
      isDayDependent: false,
    });
    expect(resolveNamed('Sancti/Urbis/05-03', 'Lectio8').text).toBe('Lectio propria.');
    expect(resolveNamed('Sancti/Urbis/05-03', 'Ant 1').text).toBe('Antiphona officii.');
    expect([...corpus.domainReferences]).toEqual([]);
  });

  test('vue de la messe : parent lu dans missa ; une section que seule la messe hérite manque à l’office', () => {
    const massSections = corpus.listSections('missa', 'Sancti/Urbis/05-03');
    expect(massSections.find((section) => section.name === 'Oratio')?.lines).toEqual(['Oratio missae.']);
    expect(massSections.map((section) => section.name)).toContain('Introitus');
    // Limite écrite (docs/modele-de-donnees.md) : la base ne garde que la vue de l'office.
    expect(corpus.listSections('horas', 'Sancti/Urbis/05-03').map((section) => section.name)).not.toContain(
      'Introitus',
    );
  });

  test('chaîne : parent emprunté à l’office, que la messe complète depuis missa', () => {
    writeLatinFile('horas', 'Sancti/Urbis/05-04', ['@Sancti/Urbis/05-03']);
    expect(resolveNamed('Sancti/Urbis/05-04', 'Oratio').text).toBe('@Sancti/Urbis/05-03:Oratio');
    expect(resolveNamed('Sancti/Urbis/05-04', 'Lectio8').text).toBe('Lectio propria.');
  });

  test('hors de la règle : fichier que la messe lit dans missa, parent que les deux lisent dans horas', () => {
    writeLatinFile('horas', 'Sancti/10-07', ['@Sancti/05-03']);
    writeLatinFile('horas', 'Commune/C4', ['[Oratio]', 'Oratio communis.']);
    writeLatinFile('horas', 'Sancti/Urbis/07-01', ['@Commune/C4']);
    expect(resolveNamed('Sancti/10-07', 'Oratio').text).toBe('Oratio officii.');
    expect(resolveNamed('Sancti/Urbis/07-01', 'Oratio').text).toBe('Oratio communis.');
    expect([...corpus.domainReferences]).toEqual([]);
  });

  test('limites écrites (aucun cas au commit épinglé) : variantes de l’office, parent différent', () => {
    writeLatinFile('horas', 'Sancti/05-05', [
      '[Oratio]',
      'Oratio officii.',
      '',
      '[Oratio] (tempore paschali)',
      'Oratio paschalis.',
    ]);
    writeLatinFile('missa', 'Sancti/05-05', ['[Oratio]', 'Oratio missae.']);
    writeLatinFile('horas', 'Sancti/Urbis/05-05', ['@Sancti/05-05']);
    // Office : [Oratio] de horas/Sancti/05-06 ; messe : missa/Sancti/05-06 n'en a pas, elle prend celle
    // de missa/Sancti/05-03 (second parent).
    writeLatinFile('horas', 'Sancti/05-06', ['[Oratio]', 'Oratio sexta.']);
    writeLatinFile('missa', 'Sancti/05-06', ['[Secreta]', 'Secreta sexta.']);
    writeLatinFile('horas', 'Sancti/Urbis/05-06', ['@Sancti/05-06', '@Sancti/05-03']);
    expect(resolveNamed('Sancti/Urbis/05-05', 'Oratio').text).toBe('Oratio officii.');
    expect(resolveNamed('Sancti/Urbis/05-06', 'Oratio').text).toBe('Oratio sexta.');
    expect([...corpus.domainReferences]).toEqual([]);
  });
});

describe('« ~ » gardé dans un texte devenu dépendant du jour par un renvoi gardé', () => {
  beforeEach(() => {
    // Comme missa/Tempora/Quad6-6 [Prelude] : lignes sans condition propre, puis un renvoi vers une
    // section à lignes conditionnelles, gardé.
    writeLatinFile('missa', 'Tempora/Quad6-6', [
      '[Prelude]',
      'v. Textus primus.',
      '~(Textus secundus:)~',
      'v. Textus tertius.',
      '@:Benedictio',
      '',
      '[Benedictio]',
      'Benedictio.',
      '(sed tempore paschali)',
      'Benedictio paschalis.',
      '',
      '[Postlude]',
      '~(Textus quartus:)',
      'v. Textus quintus.',
    ]);
  });

  test('ligne échappée : la seconde passe des conditions (moteur) la rend telle que DO', () => {
    const resolved = corpus.resolveSection(
      'missa',
      'Tempora/Quad6-6',
      corpus.listSections('missa', 'Tempora/Quad6-6')[0]!,
    );
    expect(resolved).toEqual({
      text: 'v. Textus primus.\n~(Textus secundus:)~\nv. Textus tertius.\n@Tempora/Quad6-6:Benedictio',
      isDayDependent: true,
    });
    expect(processConditionalLines(resolved.text.split('\n'))).toEqual({
      lines: [
        'v. Textus primus.',
        '(Textus secundus:)~',
        'v. Textus tertius.',
        '@Tempora/Quad6-6:Benedictio',
      ],
      isDayDependent: false,
    });
  });

  test('texte fixe : « ~ » ôté comme par Divinum Officium, rien d’échappé', () => {
    const postlude = corpus
      .listSections('missa', 'Tempora/Quad6-6')
      .find((section) => section.name === 'Postlude');
    expect(corpus.resolveSection('missa', 'Tempora/Quad6-6', postlude!)).toEqual({
      text: '(Textus quartus:)\nv. Textus quintus.',
      isDayDependent: false,
    });
  });

  test('section gardée brute : lignes brutes, « ~ » d’origine, sans second échappement', () => {
    writeLatinFile('missa', 'Tempora/Quad6-5', [
      '[Prelude]',
      '~(Textus primus:)',
      'v. Textus secundus.',
      '(sed tempore paschali)',
      'v. Textus paschalis.',
    ]);
    const section = corpus.listSections('missa', 'Tempora/Quad6-5')[0]!;
    expect(corpus.resolveSection('missa', 'Tempora/Quad6-5', section).text).toBe(
      '~(Textus primus:)\nv. Textus secundus.\n(sed tempore paschali)\nv. Textus paschalis.',
    );
  });

  test('préambule : jamais échappé, le moteur ne lui applique pas les conditions', () => {
    writeLatinFile('horas', 'Psalterium/Psalmi/Psalm900', ['~(Titulus:)', '@Tempora/Quad6-6:Benedictio']);
    const preamble = corpus
      .readFile('horas', 'Psalterium/Psalmi/Psalm900')!
      .find((section) => section.name === PREAMBLE_SECTION_NAME)!;
    expect(corpus.resolveSection('horas', 'Psalterium/Psalmi/Psalm900', preamble)).toEqual({
      text: '(Titulus:)\n@Tempora/Quad6-6:Benedictio',
      isDayDependent: true,
    });
  });
});

// La sémantique de Perl des substitutions est testée dans le moteur
// (packages/liturgy-engine/test/text/perl-substitution.test.ts). Ici : ce que le corpus en garde.
describe('applySubstitutions : substitutions refusées notées par le corpus', () => {
  const substitute = (text: string, substitutions: string) => corpus.applySubstitutions(text, substitutions);

  test('motif ou remplacement non pris en charge : texte inchangé, noté dans rejectedSubstitutions', () => {
    expect(substitute('alpha beta\n', 's/a\\bb//')).toBe('alpha beta\n');
    expect(substitute('alpha beta\n', 's/beta/$nomen/')).toBe('alpha beta\n');
    expect(substitute('alpha beta\n', 's/beta$nomen//')).toBe('alpha beta\n');
    expect(substitute('alpha beta\n', 's/(?i)beta//')).toBe('alpha beta\n');
    expect([...corpus.rejectedSubstitutions]).toEqual([
      's/a\\bb//',
      's/beta/$nomen/',
      's/beta$nomen//',
      's/(?i)beta//',
    ]);
  });
});
