// La Bible, la lectio et les prières à voix haute ; l'évangile est dans gospel.test.tsx. Tous les textes sont inventés.
import { act, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { changeDiary } from '../src/companion/use-diary';
import { setLectioStep, toggleKeptVerse } from '../src/companion/diary';
import { listeningPlayer } from '../src/listening/device-player';
import { MEDITATION_QUESTIONS } from '../src/screens/lectio/lectio-words';
import { COLORS } from '../src/theme/tokens';
import { createWholeLibrary } from '../test/companion/whole-library';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import {
  finishSentence,
  FRENCH_VOICE,
  LATIN_VOICE,
  listSaid,
  phoneVoice,
  takeSilentPhone,
} from './support/fake-speech';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

deliverLibrary({
  ...createWholeLibrary({ bibles: ['fillion', 'vulgate'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
});

beforeEach(() => {
  listeningPlayer.stop();
  takeReadyPhone();
  takeSilentPhone();
  // Un faux ne reprend pas de lui-même sa réponse d'avant.
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
});
afterEach(() => jest.restoreAllMocks());

const queryButton = (name: string) => screen.queryByRole('button', { name });
const press = (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));
const choose = (name: string) => userEvent.setup().press(screen.getByRole('radio', { name }));
const finish = () => act(async () => finishSentence());
const DRAWN = { includeHiddenElements: true };
const isMarked = (text: string | RegExp) => {
  const colors = Object.values(COLORS).map(({ selected }) => selected);
  return screen.getAllByText(text, DRAWN).some((found) => {
    for (let view: typeof found | null = found; view !== null; view = view.parent) {
      const { backgroundColor } = StyleSheet.flatten(view.props.style) ?? {};
      if (colors.includes(backgroundColor as string)) return true;
    }
    return false;
  });
};

describe('la Bible', () => {
  it('lit les versets sans leurs numéros, puis le chapitre suivant', async () => {
    await openApp('/bible?livre=jn&chapitre=20&version=fillion');
    await press('Écouter');
    expect(listSaid()[0]).toMatch(/^Verset de jn 20\./u);
    expect(isMarked(/Verset de jn 20\./u)).toBe(true);
    await finish();
    expect(listSaid().at(-1)).toMatch(/^Verset de jn 21\./u);
    expect(screen.getByRole('button', { name: /^Livre jn.21, choisir/ })).toBeOnTheScreen();
    // D'un livre à l'autre aussi.
    await finish();
    expect(listSaid().at(-1)).toMatch(/^Verset de ac 1\./u);
    expect(queryButton('Pause')).toBeOnTheScreen();
  });

  it('avec un lecteur d’écran, chaque verset sur sa ligne se marque aussi', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    await openApp('/bible?livre=jn&chapitre=20&version=fillion');
    await press('Écouter');
    await act(async () => void jest.advanceTimersByTime(2000));
    expect(listSaid()).toHaveLength(1);
    expect(isMarked(/Verset de jn 20\./u)).toBe(true);
  });

  it('en latin, seulement avec une voix latine', async () => {
    await openApp('/bible?livre=jn&chapitre=20&version=vulgate');
    expect(queryButton('Écouter')).toBeNull();
    phoneVoice.voices = [FRENCH_VOICE, LATIN_VOICE];
    await openApp('/bible?livre=jn&chapitre=20&version=vulgate');
    await press('Écouter');
    expect(phoneVoice.said[0]).toMatchObject({ language: 'la', voice: LATIN_VOICE.id });
  });

  it('changer d’onglet arrête la voix', async () => {
    await openApp('/bible?livre=jn&chapitre=20&version=fillion');
    await press('Écouter');
    await userEvent.setup().press(screen.getByRole('tab', { name: 'Accueil' }));
    expect(listeningPlayer.getState().status).toBe('idle');
    expect(phoneVoice.current).toBeNull();
  });
});

describe('une prière', () => {
  it('se lit en français, sans son latin, et se marque', async () => {
    await openApp('/oraison/pater');
    await press('Écouter');
    expect(listSaid()).toEqual(['Texte inventé pater.']);
    expect(isMarked('Texte inventé pater.')).toBe(true);
    await finish();
    expect(queryButton('Pause')).toBeNull();
  });

  it('montrée en latin, elle n’a de bouton qu’avec une voix latine', async () => {
    await openApp('/oraison/pater');
    await choose('Langue : Latin');
    expect(queryButton('Écouter')).toBeNull();
    phoneVoice.voices = [LATIN_VOICE];
    await openApp('/oraison/pater');
    await press('Écouter');
    await finish();
    await finish();
    expect(listSaid()).toEqual(['Lorem ipsum.', 'Dolor.', 'Sit amet.']);
  });

  it('changer de langue arrête la voix', async () => {
    await openApp('/oraison/pater');
    await press('Écouter');
    await choose('Langue : Latin');
    expect(listeningPlayer.getState().status).toBe('idle');
  });

  it('l’Angélus et la prière du matin s’écoutent aussi', async () => {
    await openApp('/angelus');
    await press('Écouter');
    expect(listSaid().at(-1)).toBe('Texte inventé angelus.');
    await openApp('/moment/matin');
    await press('Écouter');
    expect(listSaid().at(-1)).toBe('Texte inventé matin.');
    expect(listeningPlayer.getState().textId).toBe('moment/matin/fr');
  });
});

describe('la lectio divina', () => {
  it('lit tout le passage, d’un chapitre à l’autre', async () => {
    await openApp('/lecture/1');
    await press('Écouter');
    await finish();
    expect(listSaid().map((text) => text.slice(0, 15))).toEqual(['Verset de gn 1.', 'Verset de gn 2.']);
    expect(isMarked(/Verset de gn 2\./u)).toBe(true);
    await finish();
    expect(queryButton('Pause')).toBeNull();
  });

  it('pour méditer : le verset gardé, puis les questions', async () => {
    changeDiary((diary) => setLectioStep(toggleKeptVerse(diary, 1, 'jn|1|1'), 1, 2));
    await openApp('/lecture/1');
    await press('Écouter');
    expect(listSaid()[0]).toMatch(/Verset de jn 1\./u);
    // Trois phrases inventées au plus dans ce verset, avant les questions.
    for (let turn = 0; turn < 8 && !listSaid().at(-1)!.startsWith(MEDITATION_QUESTIONS[0].title); turn += 1) {
      await finish();
    }
    expect(isMarked(MEDITATION_QUESTIONS[0].text)).toBe(true);
    // En haut de la page, puis en bas : l'un ou l'autre quitte la méditation.
    await userEvent.setup().press(screen.getAllByRole('button', { name: 'Prier' })[0]!);
    expect(listeningPlayer.getState().status).toBe('idle');
  });
});

it('un autre texte remplace celui qui se lit : une seule voix à la fois', async () => {
  await openApp('/oraison/pater');
  await press('Écouter');
  await act(async () => router.navigate('/oraison/ave'));
  expect(phoneVoice.current).toBeNull();
  await press('Écouter');
  expect(listeningPlayer.getState().textId).toBe('priere/ave/fr');
});
