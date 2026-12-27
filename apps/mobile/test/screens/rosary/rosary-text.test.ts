// Textes d'un pas : le latin, le français, ou les deux, dans l'ordre et sans rien perdre. Textes factices.
import { createMemoryTextLookup } from '@vigilia/content-reader';
import { describe, expect, test } from 'vitest';
import { getPrayer, type PrayerId } from '../../../src/devotions/prayer-catalogue.ts';
import type { RosaryFormId, RosaryPrayer } from '../../../src/devotions/rosary-forms.ts';
import { MYSTERY_SERIES, ROSARY_STEPS, type PrayerStep } from '../../../src/devotions/rosary-steps.ts';
import type { DevotionText, RosaryPrayerKey, RosaryTexts } from '../../../src/library/library-types.ts';
import type { DisplayBlock } from '../../../src/prayer-text/display-blocks.ts';
import type { PrayerRun } from '../../../src/prayer-text/runs.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import {
  buildMeditation,
  buildStepBlocks,
  buildStepPassages,
  findMysteryText,
  FRENCH_STYLES,
  type StepSources,
} from '../../../src/screens/rosary/rosary-text.ts';
import { SAMPLE_ROSARY, sampleText } from '../../devotions/rosary-sample.ts';

const TEXTS = {
  credo: 'v. Credo lorem.',
  pater: 'v. Pater ipsum dolor.',
  ave: 'v. Ave sed eiusmod.',
  'gloria-patri': 'V. Gloria, * minim.\nR. Quis.',
} as const satisfies Partial<Record<PrayerId, string>>;
/** Ouverture de la messe : le signe de la croix est sa cinquième ligne. */
const ORDO = ['# Titre', '', '!Rubrique.', '', 'v. In nomine lorem.', 'v. Autre ligne.'].join('\n');

const lookup = createMemoryTextLookup([
  { domain: 'missa', file: 'Ordo/Ordo', section: '__preamble', text: ORDO },
  ...Object.entries(TEXTS).map(([id, text]) => {
    const [{ domain, file, section }] = getPrayer(id as PrayerId).parts;
    return { domain, file, section, text };
  }),
]);

const joinRuns = (runs: readonly PrayerRun[]) =>
  runs
    .map(({ text }) => text)
    .join('')
    .replace(/\s/g, ' ');
const readBlocks = (blocks: readonly DisplayBlock[]) =>
  blocks.map((block) => (block.kind === 'text' ? joinRuns(block.runs) : `(${block.kind})`));

const speakIn = (
  language: StepSources['voice']['language'],
  rosary: RosaryTexts | null = SAMPLE_ROSARY,
): StepSources => ({
  ...{ texts: lookup, settings: DEFAULT_SETTINGS, voice: { language, rosary }, series: 'joyful' },
});

/** Pas d'une prière seule ou de plusieurs, hors de toute forme. */
const pray = (first: RosaryPrayer, ...others: readonly RosaryPrayer[]): PrayerStep => ({
  ...{ kind: 'prayer', moment: 'decade', decade: 3, prayers: [first, ...others], count: null, bead: 10 },
});
const readStep = (step: PrayerStep, sources: StepSources) =>
  buildStepPassages(step, sources).map(({ title, latin, french, spoken }) => ({
    title: title?.title ?? null,
    latin: readBlocks(latin),
    french: french.map(joinRuns),
    spoken: spoken.replace(/\s+/g, ' '),
  }));

describe('une prière, selon la langue', () => {
  const [latin, french] = [['Ave sed eiusmod.'], [sampleText('ave')]];

  test('latin seul, français seul, ou le latin puis le français', () => {
    const read = (language: StepSources['voice']['language']) => readStep(pray('ave'), speakIn(language))[0];
    expect(read('latin')).toMatchObject({ latin, french: [], spoken: 'Ave sed eiusmod.' });
    expect(read('french')).toMatchObject({ latin: [], french, spoken: sampleText('ave') });
    expect(read('both')).toMatchObject({ latin, french, spoken: `Ave sed eiusmod. ${sampleText('ave')}` });
  });

  test('le français sous le latin est plus doux et plus petit ; seul, il a la taille du texte prié', () => {
    const styleIn = (language: StepSources['voice']['language']) =>
      buildStepPassages(pray('ave'), speakIn(language))[0]?.frenchStyle;
    expect(styleIn('both')).toEqual(FRENCH_STYLES.underLatin);
    expect(styleIn('french')).toEqual(FRENCH_STYLES.alone);
  });

  test('une prière qui n’existe qu’en français se montre en français, dans toutes les langues', () => {
    for (const language of ['latin', 'french', 'both'] as const) {
      expect(readStep(pray('litany'), speakIn(language))).toMatchObject([
        { latin: [], french: [sampleText('litany')], spoken: sampleText('litany') },
      ]);
    }
  });

  test('sans texte français, le latin se dit même si le réglage demande le français', () => {
    expect(readStep(pray('ave'), speakIn('french', null))).toMatchObject([{ latin, french: [] }]);
  });

  test('le signe de la croix latin : la ligne qui le donne, et elle seule', () => {
    expect(readStep(pray('sign-of-the-cross'), speakIn('latin'))).toMatchObject([
      { latin: ['In nomine lorem.'] },
    ]);
  });

  test('un texte latin absent est dit absent, jamais un trou', () => {
    const texts = createMemoryTextLookup([]);
    for (const prayer of ['ave', 'sign-of-the-cross'] as const) {
      const [passage] = buildStepPassages(pray(prayer), { ...speakIn('latin'), texts });
      expect(passage?.latin.map(({ kind }) => kind)).toEqual(['missing']);
    }
  });
});

describe('plusieurs prières au même pas', () => {
  test('chacune a son texte et son nom ; la première est déjà nommée par la page', () => {
    const step = pray('gloria-patri', 'o-my-jesus', 'jesus-mary');
    expect(readStep(step, speakIn('latin'))).toEqual([
      {
        title: null,
        latin: ['℣  Gloria, * minim.', '℟  Quis.'],
        french: [],
        spoken: 'Verset : Gloria, minim. Répons : Quis.',
      },
      ...(['o-my-jesus', 'jesus-mary'] as const).map((key) => ({
        ...{ title: `Titre ${key}`, latin: [], french: [sampleText(key)], spoken: sampleText(key) },
      })),
    ]);
  });

  test('un texte qui commence par son nom ne le porte pas deux fois', () => {
    const replacePrayer = (key: RosaryPrayerKey, text: DevotionText): RosaryTexts => ({
      ...SAMPLE_ROSARY,
      prayers: { ...SAMPLE_ROSARY.prayers, [key]: text },
    });
    const readTitle = (title: string, text: string) => {
      const rosary = replacePrayer('o-my-jesus', { title, paragraphs: [[{ text, strong: false }]] });
      return readStep(pray('ave', 'o-my-jesus'), speakIn('french', rosary))[1]?.title;
    };
    expect(readTitle('Ô premier vers', 'Ô premier vers, et la suite.')).toBeNull();
    // Les accents et la ponctuation ne comptent pas.
    expect(readTitle('O premier vers !', '« Ô, premier vers », et la suite.')).toBeNull();
    expect(readTitle('Autre nom', 'Ô premier vers, et la suite.')).toBe('Autre nom');
  });

  test('dans le latin, l’*Ave* qui suit une autre prière commence aussi par son nom', () => {
    const [bead, ave] = readStep(pray('first-small-bead', 'ave'), speakIn('both'));
    expect(bead).toMatchObject({ latin: [], french: [sampleText('first-small-bead')] });
    expect(ave).toMatchObject({ title: null, latin: ['Ave sed eiusmod.'], french: [sampleText('ave')] });
  });
});

describe('la grâce du mystère', () => {
  test('celle de la dizaine et de la série en cours', () => {
    const { full } = ROSARY_STEPS;
    for (const series of MYSTERY_SERIES) {
      const graces = full.flatMap((step) =>
        step.kind === 'prayer' && step.prayers[0] === 'grace'
          ? readStep(step, { ...speakIn('latin'), series }).flatMap(({ french }) => french)
          : [],
      );
      expect(graces).toEqual([1, 2, 3, 4, 5].map((rank) => `Grâce ${series} ${rank}.`));
    }
  });
});

describe('à chaque pas', () => {
  const read = (form: RosaryFormId, sources: StepSources) =>
    ROSARY_STEPS[form].flatMap((step) => (step.kind === 'prayer' ? [buildStepPassages(step, sources)] : []));

  test.each(['simple', 'full', 'mercy'] as const)('%s : aucune prière vide, dans aucune langue', (form) => {
    for (const language of ['latin', 'french', 'both'] as const) {
      for (const passages of read(form, speakIn(language))) {
        for (const { latin, french, spoken } of passages) {
          expect(latin.length + french.length).toBeGreaterThan(0);
          expect(latin.every(({ kind }) => kind === 'text')).toBe(true);
          expect(spoken.trim()).not.toBe('');
        }
        expect(new Set(passages.map(({ key }) => key)).size).toBe(passages.length);
      }
    }
  });

  test('latin : chaque prière est là, sans la bibliothèque', () => {
    for (const passages of read('latin', speakIn('both', null))) {
      for (const { latin, french } of passages) {
        expect(latin.length).toBeGreaterThan(0);
        expect(latin.every(({ kind }) => kind === 'text')).toBe(true);
        expect(french).toEqual([]);
      }
    }
  });
});

describe('le français, prêt à dessiner', () => {
  const draw = (paragraphs: DevotionText['paragraphs'], language: 'french' | 'both' = 'french') => {
    const prayers = { ...SAMPLE_ROSARY.prayers, 'gloria-patri': { title: 'Titre', paragraphs } };
    const [passage] = buildStepPassages(
      pray('gloria-patri'),
      speakIn(language, { ...SAMPLE_ROSARY, prayers }),
    );
    return passage?.french ?? [];
  };

  test('ce que tous répondent est en gras, le reste non ; rien n’est changé', () => {
    const [paragraph] = draw([
      [
        { text: 'Un seul dit. ', strong: false },
        { text: 'Tous répondent.', strong: true },
      ],
    ]);
    expect(paragraph?.map(({ text, face }) => [text, face])).toEqual([
      ['Un seul dit. ', 'regular'],
      ['Tous répondent.', 'semiBold'],
    ]);
  });

  test('la croix ✠ se dessine dans la police des signes, en rouge, à sa place', () => {
    const [paragraph = []] = draw([[{ text: 'Au nom ✠ du texte.', strong: false }]]);
    expect(joinRuns(paragraph)).toBe('Au nom ✠ du texte.');
    expect(paragraph.find(({ text }) => text === '✠')).toMatchObject({ face: 'signs', tone: 'rubric' });
  });

  test('chaque alinéa reste un alinéa', () => {
    const line = (text: string) => [{ text, strong: false }];
    expect(draw([line('Un.'), line('Deux.'), line('Trois.')], 'both').map(joinRuns)).toEqual([
      ...['Un.', 'Deux.', 'Trois.'],
    ]);
  });
});

test('sans lettrine ni signe en marge : l’œil ne saute pas soixante fois, et aucun mot ne se perd', () => {
  const read = (prayer: PrayerId) => readBlocks(buildStepBlocks(prayer, lookup, DEFAULT_SETTINGS));
  expect(read('pater')).toEqual(['Pater ipsum dolor.']);
  expect(read('gloria-patri')).toEqual(['℣  Gloria, * minim.', '℟  Quis.']);
});

describe('la méditation d’un mystère', () => {
  test('le passage, sa référence, puis l’offrande et la méditation : dans l’ordre, et entiers', () => {
    const mystery = findMysteryText({ voice: speakIn('latin').voice, series: 'luminous' }, 4)!;
    const { passage, reference, paragraphs, spoken } = buildMeditation(mystery);
    expect(passage.map(joinRuns)).toEqual(mystery.passage);
    expect(reference).toBe('Référence luminous 4');
    const said = ['Offrande luminous 4.', ...mystery.meditation];
    expect(paragraphs.map(joinRuns)).toEqual(said);
    expect(spoken).toBe([...mystery.passage, 'Référence luminous 4', 'Méditation', ...said].join(' '));
  });

  test('une offrande vide ne laisse pas de blanc', () => {
    const mystery = { ...SAMPLE_ROSARY.mysteries.joyful[0]!, offering: '' };
    expect(buildMeditation(mystery).paragraphs.map(joinRuns)).toEqual(mystery.meditation);
    expect(buildMeditation(mystery).spoken).not.toMatch(/ {2}/);
  });

  test('sans bibliothèque, aucune', () => {
    expect(findMysteryText({ voice: { language: 'both', rosary: null }, series: 'joyful' }, 1)).toBeNull();
  });
});
