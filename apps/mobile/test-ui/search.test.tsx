// De la recherche à la messe, avec la vraie base : une prière de l'ordinaire s'ouvre là où elle se dit. L'index
// des autres textes est vide ici : il demande FTS5, que le SQLite de Node 22.14 n'a pas.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { saveReadingPosition } from '../src/preferences/reading-position';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { DEFAULT_SETTINGS } from '../src/preferences/settings';
import { openApp, preferences, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

/** Écrit dans le champ, laisse la recherche se préparer, et rend le premier résultat qui porte ce nom. */
async function findResult(typed: string, name: RegExp) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Chercher dans les textes de la messe'), typed);
  return screen.findByRole('button', { name }, { timeout: 30_000 });
}

async function openResult(typed: string, name: RegExp) {
  const user = userEvent.setup();
  await user.press(await findResult(typed, name));
}

const findPartsButton = () => screen.getByRole('button', { name: /^Parties, / });

const keepPlaceInCanon = () =>
  saveReadingPosition(preferences, {
    ...{ date: '2026-12-23', massNumber: 1, blockId: 'canon-title', part: 0 },
    savedAt: Date.now() - 60_000,
  });

it('chercher une prière, appuyer : la messe s’ouvre à elle, et l’adresse redevient simple', async () => {
  await openApp('/recherche');
  await openResult('unde et memores', /^Canon, violet, ordinaire\. Mercredi 23 décembre 2026\./i);
  expect(screen).toHavePathname('/messe');
  expect(screen).toHaveSearchParams({ date: '2026-12-23', messe: '1' });
  expect(findPartsButton()).toHaveAccessibleName(/Unde et memores/);
});

it('le résultat dit au lecteur d’écran qu’il mène à la prière', async () => {
  await openApp('/recherche');
  const result = await findResult('unde et memores', /^Canon, /);
  expect(result.props.accessibilityHint).toBe('Ouvre la messe de ce jour, à cette prière');
});

it('le nom du pape se cherche tel que la page le montre ; un autre nom refait les prières', async () => {
  const savePope = (ablative: string) =>
    createSettingsSession(preferences).update({
      popeName: { ...DEFAULT_SETTINGS.popeName, accusative: `${ablative}m`, ablative },
    });
  savePope('Tertio');
  await openApp('/recherche');
  expect(await findResult('papa nostro tertio', /^Canon, .*Tertio/)).toBeOnTheScreen();
  await screen.unmount();
  savePope('Quarto');
  await openApp('/recherche');
  expect(await findResult('papa nostro quarto', /^Canon, .*Quarto/)).toBeOnTheScreen();
});

describe('un jour à plusieurs messes', () => {
  beforeEach(() => jest.setSystemTime(new Date(2026, 11, 25, 12)));

  it('sans messe suivie, ouvre celle que ce jour montre d’abord', async () => {
    await openApp('/recherche');
    await openResult('unde et memores', /^Canon, /);
    expect(screen).toHaveSearchParams({ date: '2026-12-25', messe: '1' });
  });

  it('reste dans la messe qu’on suivait', async () => {
    const user = userEvent.setup();
    await openApp('/messe?date=2026-12-25&messe=3');
    await user.press(screen.getByRole('tab', { name: 'Aujourd’hui' }));
    await user.press(screen.getByRole('button', { name: 'Rechercher' }));
    await openResult('unde et memores', /^Canon, /);
    expect(screen).toHaveSearchParams({ date: '2026-12-25', messe: '3' });
  });
});

it('une prière que ce jour n’a pas ouvre la messe qui la dit', async () => {
  await openApp('/recherche');
  await openResult('credo in unum', /^Credo, /);
  expect(screen).toHaveSearchParams({ date: '2026-12-27', messe: '1' });
  expect(findPartsButton()).toHaveAccessibleName(/Credo/);
});

it('sur la messe déjà ouverte, les prières repliées s’ouvrent', async () => {
  const user = userEvent.setup();
  await openApp('/messe');
  const fold = () => screen.getByRole('button', { name: 'Lire ces prières' });
  expect(fold()).toBeCollapsed();
  await user.press(screen.getByRole('tab', { name: 'Aujourd’hui' }));
  await user.press(screen.getByRole('button', { name: 'Rechercher' }));
  await openResult('salve regina', /^Prières après la messe basse/);
  expect(screen).toHaveSearchParams({ date: '2026-12-23', messe: '1' });
  expect(fold()).toBeExpanded();
});

describe('par un lien', () => {
  it('la partie demandée passe avant la place à reprendre', async () => {
    keepPlaceInCanon();
    await openApp('/messe?date=2026-12-23&messe=1&partie=offertory');
    expect(findPartsButton()).toHaveAccessibleName(/Offertoire/);
  });

  it('même quand « Reprendre » est éteint', async () => {
    createSettingsSession(preferences).update({ resumeReading: false });
    await openApp('/messe?partie=offertory');
    expect(findPartsButton()).toHaveAccessibleName(/Offertoire/);
  });

  it('une partie inconnue, ou que cette messe omet, est ignorée', async () => {
    keepPlaceInCanon();
    await openApp('/messe?date=2026-12-23&messe=1&partie=vespres');
    expect(findPartsButton()).toHaveAccessibleName(/Canon/);
  });
});
