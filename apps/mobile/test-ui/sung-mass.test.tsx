// La messe chantée, avec les notes de la bibliothèque : la feuille des parties suit la page. Textes inventés.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import type { AppSettings } from '../src/preferences/settings';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { createWholeLibrary } from '../test/companion/whole-library';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

deliverLibrary({ ...createWholeLibrary(), readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null });
beforeEach(() => void takeReadyPhone());

it.each<[AppSettings['massForm'], number]>([
  ['low', 1],
  ['sung', 0],
])('messe « %s » : %i ligne pour les prières après la messe basse', async (massForm, count) => {
  createSettingsSession(preferences).update({ massForm });
  await openApp('/messe');
  await userEvent.setup().press(screen.getByRole('button', { name: /^Parties/ }));
  expect(screen.getByRole('button', { name: /^Dernier Évangile/ })).toBeOnTheScreen();
  expect(screen.queryAllByRole('button', { name: /^Prières après la messe basse/ })).toHaveLength(count);
});
