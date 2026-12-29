// Chapelet : prières et méditations reprises mot pour mot des documents, sur des documents de fantaisie ; un mot changé,
// perdu ou déplacé arrête la construction.
import { rmSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { RosaryTexts } from '@vigilia/content-schema';
import { checkRosary } from '../../src/library/rosary-check.ts';
import { composeRosary, type SeriesKey } from '../../src/library/rosary-texts.ts';
import { readRosarySources, type RosarySources } from '../../src/library/word-documents.ts';
import {
  MERCY_TITLE,
  SERIES_TITLES,
  makeDocuments,
  makeTemporaryDirectory,
  replaceLine,
  writeDocuments,
  writeJson,
  type Paragraph,
  type WordDocuments,
} from './library-fixtures.ts';

const SERIES = ['joyful', 'sorrowful', 'glorious', 'luminous'] as const satisfies readonly SeriesKey[];

let directory: string;

beforeEach(() => void (directory = makeTemporaryDirectory()));
afterEach(() => rmSync(directory, { recursive: true, force: true }));

/** Écrit les documents, et les relit comme la construction. */
function readSources(documents: WordDocuments = makeDocuments()): RosarySources {
  writeDocuments(directory, documents);
  const sources = readRosarySources(directory);
  if (sources === null) throw new Error('Documents non lus.');
  return sources;
}

/** Documents où une ligne de la série joyeuse est remplacée, partout où elle est. */
function withJoyfulLine(line: string, ...replacement: Paragraph[]): WordDocuments {
  const documents = makeDocuments();
  const joyful = replaceLine(documents[SERIES_TITLES.joyful] ?? [], line, replacement);
  return { ...documents, [SERIES_TITLES.joyful]: joyful };
}

const readPrayer = ({ prayers }: RosaryTexts, key: keyof RosaryTexts['prayers']): string[] =>
  prayers[key].paragraphs.map((runs) =>
    runs.map(({ text, strong }) => (strong ? `*${text}*` : text)).join(''),
  );

describe('mystères', () => {
  test('les quatre séries ont cinq mystères, dans l’ordre du document, chacun avec son texte entier', () => {
    const { mysteries } = composeRosary(readSources());
    const names = { joyful: 'joyeux', sorrowful: 'douloureux', glorious: 'glorieux', luminous: 'lumineux' };
    for (const series of SERIES) {
      const name = names[series];
      expect(mysteries[series]).toEqual(
        [1, 2, 3, 4, 5].map((rank) => ({
          title: `Titre ${name} ${rank}`,
          passage: [`Passage ${name} ${rank}.`],
          reference: `Lc ${rank}, 1-2`,
          offering: `Offrande ${name} ${rank}, phrase une.`,
          meditation: [`Méditation ${name} ${rank}, alinéa un.`, `Méditation ${name} ${rank}, alinéa deux.`],
          grace: `Grâces du mystère ${name} ${rank}, descendez.`,
        })),
      );
    }
  });

  test('les fautes, les majuscules et les accents de la méditation restent ; seule la typographie change', () => {
    const documents = withJoyfulLine(
      'Méditation joyeux 2, alinéa un.',
      `Ô  mere, j'ai dis : "faute gardée" et Voila le mot  ! PAUVRES pécheur ; fin`,
    );
    const sources = readSources(documents);
    const rosary = composeRosary(sources);
    expect(rosary.mysteries.joyful[1]?.meditation[0]).toBe(
      'Ô mere, j’ai dis\u00a0: “faute gardée” et Voila le mot\u00a0! PAUVRES pécheur\u00a0; fin',
    );
    expect(checkRosary(sources, rosary).differences).toEqual([]);
  });

  test('le passage peut suivre le titre, tenir en deux alinéas, ou avoir des guillemets droits', () => {
    const inline = withJoyfulLine(
      '3e Mystère joyeux : Titre joyeux 3.',
      '3e Mystère joyeux : Titre joyeux 3. « Passage collé. » (Lc 3,4-5)',
    );
    const documents = {
      ...inline,
      [SERIES_TITLES.joyful]: replaceLine(
        replaceLine(inline[SERIES_TITLES.joyful] ?? [], '« Passage joyeux 3. » (Lc 3, 1-2)', []),
        '« Passage joyeux 4. » (Lc 4, 1-2)',
        ['"Alinéa un', 'alinéa deux". (Mt 4, 1.3)'],
      ),
    };
    const sources = readSources(documents);
    const rosary = composeRosary(sources);
    expect(rosary.mysteries.joyful[2]).toMatchObject({
      title: 'Titre joyeux 3',
      passage: ['Passage collé.'],
      reference: 'Lc 3, 4-5',
    });
    expect(rosary.mysteries.joyful[3]).toMatchObject({
      passage: ['Alinéa un', 'alinéa deux.'],
      reference: 'Mt 4, 1.3',
    });
    expect(checkRosary(sources, rosary).differences).toEqual([]);
  });

  test.each<[string, string, Paragraph[], RegExp]>([
    ['un mystère de moins', '5e Mystère joyeux : Titre joyeux 5.', [], /joyful : cinq mystères attendus/],
    ['une référence absente', '« Passage joyeux 1. » (Lc 1, 1-2)', ['« Passage. »'], /mystère 1 : référence/],
    [
      'des guillemets absents',
      '« Passage joyeux 1. » (Lc 1, 1-2)',
      ['Passage. (Lc 1, 1)'],
      /mystère 1 : guillemets/,
    ],
    ['une grâce absente', 'Grâces du mystère joyeux 2, descendez.', [], /mystère 2 : grâce introuvable/],
    [
      'une offrande vide',
      'Méditation : Offrande joyeux 4, phrase une.',
      ['Méditation :'],
      /mystère 4 : titre, offrande/,
    ],
  ])('%s se dit, avec sa place', (_label, line, replacement, message) => {
    const sources = readSources(withJoyfulLine(line, ...replacement));
    expect(() => composeRosary(sources)).toThrow(message);
  });
});

describe('prières', () => {
  test('mot pour mot, sans les consignes qui ne se disent pas', () => {
    const rosary = composeRosary(readSources());
    const read = (key: keyof RosaryTexts['prayers']) => [
      rosary.prayers[key].title,
      ...readPrayer(rosary, key),
    ];
    expect(read('sign-of-the-cross')).toEqual(['Signe de la croix', 'Croix de fantaisie.']);
    expect(read('pater')).toEqual(['Notre Père', 'Notre Père de fantaisie.']);
    expect(read('ave')).toEqual([
      'Je vous salue Marie',
      'Je vous salue, Marie, ligne une,',
      'ligne deux.',
      'Amen',
    ]);
    // Les sauts de ligne que le fichier a perdus reviennent.
    expect(read('credo')).toEqual([
      'Credo',
      'Première ligne du symbole,',
      'Deuxième ligne du symbole\u00a0;',
      'Troisième ligne.',
    ]);
    expect(read('contrition')).toEqual(['Acte de contrition', 'contrition de fantaisie.']);
    expect(read('final-prayer')).toEqual(['Prière', 'Dernière oraison, alinéa un.', 'Alinéa deux.']);
    expect(read('final-versicles').slice(1)).toEqual(['Ô Dieu écoutez la fantaisie.', 'Verset final.']);
    expect(read('we-fly-to-you').slice(1)).toEqual([
      'Nous nous réfugions dans la fantaisie.',
      'Ligne finale.',
    ]);
    expect(read('mercy-opening')).toEqual(['Prières d’ouverture', 'Ouverture de fantaisie.']);
    expect(read('blood-and-water')).toEqual(['Ô Sang et Eau', 'Ô Sang et Eau, fantaisie.']);
    expect(read('sorrowful-passion')).toEqual(['Par sa douloureuse Passion', 'demande de la dizaine.']);
  });

  test('litanies : ce que tous répondent reste en gras, les puces partent', () => {
    expect(readPrayer(composeRosary(readSources()), 'litany')).toEqual([
      'Titre un, *réponse une*',
      'Titre deux, réponse deux',
    ]);
  });

  test('une prière absente se dit par son nom', () => {
    const sources = readSources(withJoyfulLine('Acte de contrition : contrition de fantaisie.'));
    expect(() => composeRosary(sources)).toThrow(/Acte de contrition/);
  });
});

describe('contrôle, mot à mot', () => {
  test('documents justes : tout est retrouvé, et chaque consigne ôtée est comptée', () => {
    const sources = readSources();
    const { simplifiedWords, instructions, differences } = checkRosary(sources, composeRosary(sources));
    expect(differences).toEqual([]);
    expect(simplifiedWords).toBeGreaterThan(400);
    // Quatre séries, deux formes ; la prière, elle, n'est pas une consigne.
    expect(instructions.get('signe de la Croix')).toBe(8);
    expect(instructions.get('3 fois')).toBe(4);
    expect(instructions.get('1 Gloire au Père')).toBe(40);
    expect(instructions.get('(x10)')).toBe(5);
    expect([...instructions.keys()].filter((line) => line.includes('Petit Journal'))).toHaveLength(2);
  });

  const [LINE_ONE, LINE_TWO] = ['Méditation glorieux 3, alinéa un.', 'Méditation glorieux 3, alinéa deux.'];

  /** Document composé où la méditation du 3e mystère glorieux est remplacée. */
  function withMeditation(rosary: RosaryTexts, meditation: readonly string[]): RosaryTexts {
    const glorious = rosary.mysteries.glorious.map((mystery, rank) =>
      rank === 2 ? { ...mystery, meditation } : mystery,
    );
    return { ...rosary, mysteries: { ...rosary.mysteries, glorious } };
  }

  test.each([
    ['un mot changé', [LINE_ONE.replace('alinéa', 'paragraphe'), LINE_TWO]],
    ['un mot ôté', [LINE_ONE.replace('glorieux ', ''), LINE_TWO]],
    ['un mot ajouté', [LINE_ONE, `${LINE_TWO} Amen`]],
    ['une majuscule', [LINE_ONE.replace('alinéa', 'Alinéa'), LINE_TWO]],
    ['un accent', [LINE_ONE.replace('Méditation', 'Meditation'), LINE_TWO]],
    ['une virgule ôtée', [LINE_ONE.replace(',', ''), LINE_TWO]],
    ['un alinéa ôté', [LINE_ONE]],
    ['deux alinéas échangés', [LINE_TWO, LINE_ONE]],
    ['la méditation d’un autre mystère', ['Méditation glorieux 4, alinéa un.', LINE_TWO]],
  ])('%s dans une méditation arrête la construction', (_label, meditation) => {
    const sources = readSources();
    const altered = withMeditation(composeRosary(sources), meditation);
    expect(() => checkRosary(sources, altered)).toThrow(
      /^Chapelet glorious, simplifié : mot \d+, « .+ » et non « .+ »/,
    );
  });

  test('un texte du document que la lecture laisse de côté arrête la construction', () => {
    // Placé là où rien ne l'attend : la lecture le saute, le contrôle le voit.
    const sources = readSources(withJoyfulLine('1 Gloire au Père', '1 Gloire au Père', 'Prière inattendue.'));
    expect(() => checkRosary(sources, composeRosary(sources))).toThrow(
      /joyful, simplifié : mot \d+, « Prière »/,
    );
  });

  test('une forme complète ou la Miséricorde qui dit autre chose se signale, sans arrêter', () => {
    const documents = makeDocuments();
    const sources = readSources({
      ...documents,
      [SERIES_TITLES.luminous]: replaceLine(documents[SERIES_TITLES.luminous] ?? [], 'Ligne finale.', [
        'Autre fin.',
      ]),
      [MERCY_TITLE]: replaceLine(documents[MERCY_TITLE] ?? [], 'ligne deux.', ['ligne trois.']),
    });
    const { differences } = checkRosary(sources, composeRosary(sources));
    expect(differences).toEqual([
      expect.stringMatching(/^luminous, forme complète : mot \d+, « Autre » et non « Ligne »$/),
      expect.stringMatching(/^Miséricorde : mot \d+, « trois » et non « deux »$/),
    ]);
  });
});

describe('fichiers du propriétaire', () => {
  test('absents, en tout ou en partie : pas de document', () => {
    expect(readRosarySources(directory)).toBeNull();
    writeJson(`${directory}/documents.json`, {});
    expect(readRosarySources(directory)).toBeNull();
  });

  test.each([
    ['deux documents pour une série', { 'autres mystères joyeux.docx': [] }, /2 document\(s\)/],
    ['aucun document', { [SERIES_TITLES.joyful]: undefined }, /0 document\(s\)/],
  ])('%s : la lecture s’arrête', (_label, change, message) => {
    const documents = Object.entries({ ...makeDocuments(), ...change }).filter(
      ([, value]) => value !== undefined,
    );
    const sources = readSources(Object.fromEntries(documents) as WordDocuments);
    expect(() => composeRosary(sources)).toThrow(message);
  });

  test('un nom de fichier aux accents écrits en deux signes est reconnu', () => {
    const { [MERCY_TITLE]: mercy = [], ...others } = makeDocuments();
    const sources = readSources({ ...others, [MERCY_TITLE.normalize('NFD')]: mercy });
    expect(readPrayer(composeRosary(sources), 'eternal-father')).toEqual(['offrande de la dizaine.']);
  });
});
