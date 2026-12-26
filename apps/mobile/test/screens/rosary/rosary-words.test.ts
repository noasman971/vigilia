// Mots du chapelet : ce que la page montre et ce que le lecteur d'écran dit, à chaque pas.
import { describe, expect, test } from 'vitest';
import type { RosaryFormId } from '../../../src/devotions/rosary-forms.ts';
import {
  DECADES,
  MYSTERY_SERIES,
  ROSARY_STEPS,
  type MysterySeries,
  type RosaryStep,
} from '../../../src/devotions/rosary-steps.ts';
import {
  describeMystery,
  describeRosaryStep,
  nameMystery,
  nameRosaryPrayer,
  SERIES_CHOICES,
  SERIES_NAMES,
  speakMystery,
  type RosaryVoice,
} from '../../../src/screens/rosary/rosary-words.ts';
import { SAMPLE_ROSARY } from '../../devotions/rosary-sample.ts';

const LATIN: RosaryVoice = { language: 'latin', rosary: SAMPLE_ROSARY };
const FRENCH: RosaryVoice = { language: 'french', rosary: SAMPLE_ROSARY };
const BOTH: RosaryVoice = { language: 'both', rosary: SAMPLE_ROSARY };
/** Une app sans texte français, quel que soit le réglage. */
const LATIN_ONLY: RosaryVoice = { language: 'french', rosary: null };

/** Une prière d'une forme, ses noms en clés : « 3 ave 4 ». */
function findPrayer(form: RosaryFormId, wanted: string) {
  for (const step of ROSARY_STEPS[form]) {
    if (step.kind !== 'prayer') continue;
    const words = [step.decade, step.prayers[0], step.count?.rank];
    if (words.filter((word) => word !== null && word !== undefined).join(' ') === wanted) return step;
  }
  throw new Error(`Aucun pas « ${wanted} » dans ${form}.`);
}
const describeAt = (
  form: RosaryFormId,
  wanted: string,
  voice = BOTH,
  series: MysterySeries | null = 'joyful',
) => describeRosaryStep(findPrayer(form, wanted), series, voice);

const speak = (step: RosaryStep, series: MysterySeries | null, voice: RosaryVoice) =>
  step.kind === 'mystery'
    ? speakMystery(step, series ?? 'joyful')
    : describeRosaryStep(step, series, voice).spoken;

describe('describeRosaryStep', () => {
  test('à un Ave : son nom, son compte, son mystère ; le lecteur d’écran dit la dizaine', () => {
    expect(describeAt('simple', '3 ave 4')).toEqual({
      title: { title: 'Ave', language: 'la' },
      following: [],
      place: '3ᵉ mystère : La Nativité',
      count: { rank: 4, of: 10 },
      spoken: 'Ave, 4 sur 10, troisième dizaine',
    });
    expect(describeAt('simple', '1 pater')).toMatchObject({
      place: '1er mystère : L’Annonciation',
      count: null,
      spoken: 'Pater, première dizaine',
    });
  });

  test('en français, les mêmes pas portent leur nom français', () => {
    expect(describeAt('simple', '3 ave 4', FRENCH)).toMatchObject({
      title: { title: 'Je vous salue, Marie', language: 'fr' },
      spoken: 'Je vous salue, Marie, 4 sur 10, troisième dizaine',
    });
    expect(describeAt('simple', 'credo', FRENCH).spoken).toBe('Je crois en Dieu');
    expect(describeAt('simple', 'sign-of-the-cross', FRENCH).spoken).toBe('Signe de la croix');
  });

  test('au pendant, le compte sans dizaine ni mystère', () => {
    expect(describeAt('simple', 'ave 2')).toMatchObject({ place: null, spoken: 'Ave, 2 sur 3' });
  });

  test('plusieurs prières au même pas : toutes sont nommées, dans l’ordre', () => {
    const { title, following, spoken } = describeAt('full', '5 gloria-patri');
    expect(title).toEqual({ title: 'Gloria Patri', language: 'la' });
    expect(following).toEqual([
      { title: 'Titre o-my-jesus', language: 'fr' },
      { title: 'Titre jesus-mary', language: 'fr' },
      { title: 'Titre o-mary-conceived', language: 'fr' },
    ]);
    expect(spoken).toBe(
      'Gloria Patri, puis Titre o-my-jesus, puis Titre jesus-mary, puis Titre o-mary-conceived, cinquième dizaine',
    );
  });

  test('une prière qui n’existe qu’en français garde son nom français, même en latin', () => {
    expect(describeAt('full', 'final-prayer', LATIN).title).toEqual({
      title: 'Titre final-prayer',
      language: 'fr',
    });
    expect(describeAt('full', '2 grace', LATIN).spoken).toBe('Grâces du mystère, deuxième dizaine');
  });

  test('sans texte français, le nom est latin, quel que soit le réglage', () => {
    expect(describeAt('latin', '1 pater', LATIN_ONLY).title).toEqual({ title: 'Pater', language: 'la' });
    expect(nameRosaryPrayer('ave', { ...LATIN_ONLY, language: 'both' }).title).toBe('Ave');
  });

  test('la Miséricorde dit la dizaine, jamais un mystère', () => {
    expect(describeAt('mercy', '2 sorrowful-passion 7', FRENCH, null)).toMatchObject({
      place: 'Deuxième dizaine',
      count: { rank: 7, of: 10 },
      spoken: 'Titre sorrowful-passion, 7 sur 10, deuxième dizaine',
    });
  });
});

describe('à toute place', () => {
  const VOICES = { LATIN, FRENCH, BOTH, LATIN_ONLY };
  const CASES = (Object.keys(ROSARY_STEPS) as RosaryFormId[]).flatMap((form) =>
    Object.entries(VOICES)
      // La forme latine est celle d'une app sans textes, et elle seule.
      .filter(([, { rosary }]) => (rosary === null) === (form === 'latin'))
      .map(([name, voice]) => ({ form, name, voice })),
  );

  test.each(CASES)('$form, $name : deux pas qui se suivent ne se disent jamais pareil', ({ form, voice }) => {
    for (const series of form === 'mercy' ? [null] : MYSTERY_SERIES) {
      const spoken = ROSARY_STEPS[form].map((step) => speak(step, series, voice));
      for (const [rank, sentence] of spoken.entries()) {
        expect(sentence.trim()).not.toBe('');
        expect(sentence).not.toBe(spoken[rank + 1]);
      }
      // Dans les dizaines, une phrase dit à elle seule où l'on en est.
      expect(new Set(spoken).size).toBe(spoken.length);
    }
  });

  test.each(CASES)('$form, $name : aucun mot ne compte ni ne félicite', ({ form, voice }) => {
    const words = ROSARY_STEPS[form].flatMap((step) => {
      if (step.kind === 'mystery') return [speakMystery(step, 'sorrowful')];
      const { place, spoken } = describeRosaryStep(step, 'sorrowful', voice);
      return [place ?? '', spoken];
    });
    expect(words.join(' ')).not.toMatch(/bravo|félicit|reste|encore|terminé|total|sur 60|sur 50/i);
  });
});

describe('les mystères', () => {
  test('quatre séries, chacune avec son nom, dans l’ordre des choix', () => {
    expect(SERIES_CHOICES.map(({ value, label }) => [value, label, SERIES_NAMES[value]])).toEqual([
      ['joyful', 'Joyeux', 'Mystères joyeux'],
      ['sorrowful', 'Douloureux', 'Mystères douloureux'],
      ['glorious', 'Glorieux', 'Mystères glorieux'],
      ['luminous', 'Lumineux', 'Mystères lumineux'],
    ]);
  });

  test('vingt noms différents, et leur rang en toutes lettres', () => {
    const names = MYSTERY_SERIES.flatMap((series) => DECADES.map((decade) => nameMystery(series, decade)));
    expect(new Set(names).size).toBe(20);
    expect(describeMystery('joyful', 2)).toBe('Deuxième mystère joyeux');
    expect(describeMystery('luminous', 5)).toBe('Cinquième mystère lumineux');
  });

  test('devant la page d’un mystère, le lecteur d’écran dit son rang, sa série et son nom', () => {
    expect(speakMystery({ kind: 'mystery', decade: 3 }, 'glorious')).toBe(
      'Troisième mystère glorieux : La Pentecôte',
    );
  });

  test('les cinq mystères d’une série sont dans leur ordre', () => {
    expect(DECADES.map((decade) => nameMystery('sorrowful', decade))).toEqual([
      'L’Agonie au jardin des Oliviers',
      'La Flagellation',
      'Le Couronnement d’épines',
      'Le Portement de la Croix',
      'Le Crucifiement et la mort de Jésus',
    ]);
    expect(DECADES.map((decade) => nameMystery('glorious', decade))).toEqual([
      'La Résurrection',
      'L’Ascension',
      'La Pentecôte',
      'L’Assomption de la Vierge Marie',
      'Le Couronnement de la Vierge Marie',
    ]);
  });
});
