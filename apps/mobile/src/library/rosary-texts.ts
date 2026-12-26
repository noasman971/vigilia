/**
 * Document « rosary » de la bibliothèque : les mystères, leurs méditations et les prières, contrôlés champ par
 * champ. Aucun texte n'est changé ; un document incomplet, ou dont un texte est vide, est refusé en entier plutôt que
 * montré avec un trou. Pur.
 */
import type {
  DevotionRun,
  DevotionText,
  MysteryText,
  RosaryPrayerKey,
  RosaryTexts,
} from './library-types.ts';
import { asBoolean, asFields, asFilledList, asFilledText, FieldError } from './read-fields.ts';

const MYSTERIES_PER_SERIES = 5;

function readRun(value: unknown, where: string): DevotionRun {
  const run = asFields(value, where);
  return { text: asFilledText(run.text, `${where}.text`), strong: asBoolean(run.strong, `${where}.strong`) };
}

const readParagraph = (value: unknown, where: string) => asFilledList(value, readRun, where);

function readPrayer(value: unknown, where: string): DevotionText {
  const prayer = asFields(value, where);
  return {
    title: asFilledText(prayer.title, `${where}.title`),
    paragraphs: asFilledList(prayer.paragraphs, readParagraph, `${where}.paragraphs`),
  };
}

function readMystery(value: unknown, where: string): MysteryText {
  const mystery = asFields(value, where);
  return {
    title: asFilledText(mystery.title, `${where}.title`),
    passage: asFilledList(mystery.passage, asFilledText, `${where}.passage`),
    reference: asFilledText(mystery.reference, `${where}.reference`),
    offering: asFilledText(mystery.offering, `${where}.offering`),
    meditation: asFilledList(mystery.meditation, asFilledText, `${where}.meditation`),
    grace: asFilledText(mystery.grace, `${where}.grace`),
  };
}

function readSeries(value: unknown, where: string): readonly MysteryText[] {
  const series = asFilledList(value, readMystery, where);
  if (series.length !== MYSTERIES_PER_SERIES) throw new FieldError(where, 'cinq mystères');
  return series;
}

/**
 * Lit le document « rosary ».
 * @param json Contenu de `documents`, tel que dans la base.
 * @throws {FieldError} Champ absent, vide ou d'une autre forme ; {SyntaxError} JSON abîmé.
 */
export function parseRosaryTexts(json: string): RosaryTexts {
  const root = asFields(JSON.parse(json), 'rosary');
  const mysteries = asFields(root.mysteries, 'mysteries');
  const prayers = asFields(root.prayers, 'prayers');
  const prayer = (key: RosaryPrayerKey) => readPrayer(prayers[key], `prayers.${key}`);
  return {
    mysteries: {
      joyful: readSeries(mysteries.joyful, 'mysteries.joyful'),
      sorrowful: readSeries(mysteries.sorrowful, 'mysteries.sorrowful'),
      glorious: readSeries(mysteries.glorious, 'mysteries.glorious'),
      luminous: readSeries(mysteries.luminous, 'mysteries.luminous'),
    },
    prayers: {
      'sign-of-the-cross': prayer('sign-of-the-cross'),
      credo: prayer('credo'),
      pater: prayer('pater'),
      ave: prayer('ave'),
      'gloria-patri': prayer('gloria-patri'),
      'o-my-jesus': prayer('o-my-jesus'),
      'o-mary-conceived': prayer('o-mary-conceived'),
      'holy-spirit': prayer('holy-spirit'),
      contrition: prayer('contrition'),
      offering: prayer('offering'),
      'nicene-creed': prayer('nicene-creed'),
      'first-small-bead': prayer('first-small-bead'),
      'second-small-bead': prayer('second-small-bead'),
      'third-small-bead': prayer('third-small-bead'),
      'jesus-mary': prayer('jesus-mary'),
      'final-prayer': prayer('final-prayer'),
      'final-versicles': prayer('final-versicles'),
      litany: prayer('litany'),
      'we-fly-to-you': prayer('we-fly-to-you'),
      'mercy-opening': prayer('mercy-opening'),
      'blood-and-water': prayer('blood-and-water'),
      'eternal-father': prayer('eternal-father'),
      'sorrowful-passion': prayer('sorrowful-passion'),
    },
  };
}
