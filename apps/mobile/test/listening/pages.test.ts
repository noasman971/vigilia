// Ce que chaque page fait lire, et comment elle suit la voix.
import { describe, expect, it } from 'vitest';
import { breakPrayerLines, listPrayerUnits } from '../../src/companion/tongues.ts';
import { findFollowOffset } from '../../src/listening/follow-page.ts';
import { describeProblem, formatRate, sayRate } from '../../src/listening/listening-words.ts';
import { listGospelUnits } from '../../src/screens/gospel/gospel-listening.ts';
import { listMeditationUnits, listPassageUnits } from '../../src/screens/lectio/lectio-listening.ts';
import { MEDITATION_QUESTIONS } from '../../src/screens/lectio/lectio-words.ts';

const texts = (units: readonly { readonly text: string }[]) => units.map(({ text }) => text);

describe('les prières', () => {
  const boat = { place: 'bateau', latin: 'Navis.', french: 'Le bateau.' };
  const port = { place: 'port', latin: 'Portus.', french: '' };

  it('se lisent en français s’il est montré, sinon en latin', () => {
    expect(listPrayerUnits([boat], 'both')).toMatchObject({
      language: 'fr',
      units: [{ text: 'Le bateau.' }],
    });
    expect(listPrayerUnits([boat], 'latin')).toMatchObject({ language: 'la', units: [{ text: 'Navis.' }] });
    expect(listPrayerUnits([port], 'french')).toMatchObject({ language: 'la', units: [{ text: 'Portus.' }] });
  });

  it('le latin se tait parmi des prières françaises', () => {
    expect(texts(listPrayerUnits([port, boat], 'both').units)).toEqual(['Le bateau.']);
  });

  it('se coupent où la page passe à la ligne', () => {
    const text = '℣. Un vent. ℟. Une voile. Prions. Pour la mer.';
    expect(breakPrayerLines(text).split('\n')).toHaveLength(3);
    const units = listPrayerUnits([{ place: 'mer', latin: '', french: text }], 'both').units;
    expect(texts(units)).toEqual(['Un vent.', 'Une voile.', 'Prions.', 'Pour la mer.']);
  });
});

describe('l’évangile', () => {
  const french = {
    announcement: ['Suite du voyage.'],
    paragraphs: ['En mer, <i>il</i> partit.\n✠ Il arriva.'],
  };
  it('se lit en français seulement s’il est montré', () => {
    expect(texts(listGospelUnits(french, 'both'))).toEqual([
      'Suite du voyage.',
      'En mer, il partit.',
      'Il arriva.',
    ]);
    expect(listGospelUnits(french, 'latin')).toEqual([]);
    expect(listGospelUnits(null, 'french')).toEqual([]);
  });
});

describe('la lectio', () => {
  const readChapter = (book: string, chapter: number) =>
    [1, 2].map((number) => ({ number, text: `${book} ${chapter}, vague ${number}.`, endsParagraph: false }));

  it('lit tous les chapitres du passage, dans l’ordre', () => {
    const units = listPassageUnits([{ book: 'mer', first: 1, last: 2 }], readChapter);
    expect(units.map(({ key }) => key)).toEqual(['mer|1.1', 'mer|1.2', 'mer|2.1', 'mer|2.2']);
  });

  it('pour méditer : les versets gardés, puis les questions de la page', () => {
    const units = listMeditationUnits(['mer|2|1', 'mer|9|40'], readChapter);
    expect(units[0]).toEqual({
      key: expect.stringMatching(/^mer\|2\|1\./u) as string,
      text: '« mer 2, vague 1. »',
    });
    expect(texts(units.slice(1))).toEqual(MEDITATION_QUESTIONS.map(({ title, text }) => `${title} ${text}`));
  });
});

describe('la page suit la voix', () => {
  const view = { top: 100, height: 600, offset: 1000 };
  it('ne bouge pas tant que la phrase se voit bien', () => {
    expect(findFollowOffset(view, 200)).toBeNull();
    expect(findFollowOffset(view, 460)).toBeNull();
  });
  it('ramène une phrase trop basse, ou passée plus haut', () => {
    expect(findFollowOffset(view, 650)).toBe(1000 + 550 - 132);
    expect(findFollowOffset(view, -300)).toBe(1000 - 400 - 132);
  });
  it('ne remonte pas plus haut que la page, et ne demande rien sans mesure', () => {
    expect(findFollowOffset({ ...view, offset: 0 }, 110)).toBeNull();
    expect(findFollowOffset({ ...view, offset: 50 }, 90)).toBe(0);
    expect(findFollowOffset({ ...view, height: 0 }, 650)).toBeNull();
  });
});

describe('les mots', () => {
  it('écrivent la vitesse à la française', () => {
    expect(formatRate(1.2)).toBe('× 1,2');
    expect(sayRate(1)).toBe('Vitesse : 1. Réglages de l’écoute');
  });
  it('disent comment installer une voix, selon le téléphone', () => {
    expect(describeProblem('no-voice', 'ios').join(' ')).toMatch(/pas de voix française.*Contenu énoncé/u);
    expect(describeProblem('failed', 'android').join(' ')).toMatch(/pas pu lire.*synthèse vocale/u);
  });
});
