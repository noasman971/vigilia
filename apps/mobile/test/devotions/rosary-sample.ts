// Textes du chapelet de fantaisie : chacun dit sa place, aucun n'est une prière. Le dépôt est public.
import type { MysteryText, RosaryPrayerKey, RosaryTexts } from '../../src/library/library-types.ts';
import type { MysterySeries } from '../../src/devotions/rosary-steps.ts';

const PRAYER_KEYS = [
  ...['sign-of-the-cross', 'credo', 'pater', 'ave', 'gloria-patri', 'o-my-jesus', 'o-mary-conceived'],
  ...['holy-spirit', 'contrition', 'offering', 'nicene-creed', 'first-small-bead', 'second-small-bead'],
  ...['third-small-bead', 'jesus-mary', 'final-prayer', 'final-versicles', 'litany', 'we-fly-to-you'],
  ...['mercy-opening', 'blood-and-water', 'eternal-father', 'sorrowful-passion'],
] as readonly RosaryPrayerKey[];

const writeMystery = (series: MysterySeries, rank: number): MysteryText => ({
  title: `Titre ${series} ${rank}`,
  passage: [`Passage ${series} ${rank}, alinéa 1.`, `Passage ${series} ${rank}, alinéa 2.`],
  reference: `Référence ${series} ${rank}`,
  offering: `Offrande ${series} ${rank}.`,
  meditation: [`Méditation ${series} ${rank}, alinéa 1.`, `Méditation ${series} ${rank}, alinéa 2.`],
  grace: `Grâce ${series} ${rank}.`,
});

const writeSeries = (series: MysterySeries) => [1, 2, 3, 4, 5].map((rank) => writeMystery(series, rank));

/** Texte français d'une prière de fantaisie. */
export const sampleText = (key: RosaryPrayerKey): string => `Texte de ${key}.`;

/** Les textes d'une bibliothèque entière. */
export const SAMPLE_ROSARY: RosaryTexts = {
  mysteries: {
    joyful: writeSeries('joyful'),
    sorrowful: writeSeries('sorrowful'),
    glorious: writeSeries('glorious'),
    luminous: writeSeries('luminous'),
  },
  prayers: Object.fromEntries(
    PRAYER_KEYS.map((key) => [
      key,
      { title: `Titre ${key}`, paragraphs: [[{ text: sampleText(key), strong: false }]] },
    ]),
  ) as unknown as RosaryTexts['prayers'],
};
