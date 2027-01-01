import { loadAsync, useFonts } from 'expo-font';
import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { backupPort } from '../backup/backup-port';
import { cleanUpAtLaunch } from '../backup/clean-up-at-launch';
import { ContentProvider, useContentState } from '../content/content-context';
import { LibraryProvider } from '../library/library-context';
import { todayInPhoneTimeZone } from '../liturgy/day-view';
import { replayEarlyAddress } from '../navigation/early-address';
import { describeNavigationTheme } from '../navigation/navigation-theme';
import { SettingsProvider, useSettings } from '../preferences/settings-context';
import { preferences } from '../preferences/store';
import { BarsProvider } from '../reading/bars-context';
import { DiaryKeeper } from '../screens/confession/diary-keeper';
import { ReminderKeeper } from '../screens/confession/reminder-keeper';
import { InstallationScreen } from '../screens/installation/installation-screen';
import { SearchProvider } from '../search/search-context';
import { AppThemeProvider, useAppTheme } from '../theme/app-theme';
import { describeWindowTheme, prepareStartup } from '../theme/startup';
import { applyWindowTheme, revealApp, startupDevice } from '../theme/window-theme';
import { BriefNotice } from '../ui/brief-notice';
import { FONT_FILES } from '../ui/font-files';

// Au chargement du module, avant tout rendu : la fenêtre a déjà le fond du thème choisi.
prepareStartup(startupDevice);
// Les polices aussi se demandent dès maintenant : le téléphone les prépare pendant que l'app ouvre ses textes. `useFonts` les
// attend, et dit un échec.
loadAsync(FONT_FILES).catch(() => undefined);

/** Un lien vers un écran sans onglet garde l'accueil derrière lui. */
export const unstable_settings = { anchor: '(tabs)' };

/**
 * Racine de l'app. L'ordre compte : le thème lit les réglages, la recherche lit la base, les barres lisent le
 * thème. Le moteur n'a pas de fournisseur : `useEngine` part de la base ouverte.
 */
export default function RootLayout() {
  useEffect(() => cleanUpAtLaunch(preferences, backupPort, todayInPhoneTimeZone(new Date())), []);
  return (
    <SettingsProvider>
      <AppThemeProvider>
        <ContentProvider>
          <SearchProvider>
            <BarsProvider>
              <AppFrame />
            </BarsProvider>
          </SearchProvider>
        </ContentProvider>
      </AppThemeProvider>
    </SettingsProvider>
  );
}

function AppFrame() {
  const theme = useAppTheme();
  const { settings } = useSettings();
  const { state } = useContentState();
  const [areFontsLoaded, fontError] = useFonts(FONT_FILES);
  const window = describeWindowTheme(settings.theme, theme.name);

  useEffect(
    () => applyWindowTheme(describeWindowTheme(settings.theme, theme.name)),
    [settings.theme, theme.name],
  );

  // L'écran de démarrage est encore là. Une police illisible n'arrête rien : celle du téléphone la remplace.
  if (!areFontsLoaded && fontError === null) return null;
  return (
    <ThemeProvider value={describeNavigationTheme(theme)}>
      <StatusBar style={window.statusBarInk} />
      <View style={{ flex: 1, backgroundColor: theme.colors.background }} onLayout={revealApp}>
        {state.status === 'ready' ? (
          // Ici, et pas plus haut : la bibliothèque ne s'installe qu'une fois les textes de la messe prêts.
          <LibraryProvider>
            <Screens />
            <DiaryKeeper />
            <ReminderKeeper />
            <BriefNotice />
          </LibraryProvider>
        ) : (
          <InstallationScreen />
        )}
      </View>
    </ThemeProvider>
  );
}

/** Pile des écrans, sans en-tête : chacun porte son titre et son « Retour » en bas. */
function Screens() {
  const { colors, duration } = useAppTheme();
  useEffect(() => replayEarlyAddress(), []);
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // iOS a déjà son glissement, avec le geste pour revenir.
        animation: duration.page === 0 ? 'none' : Platform.OS === 'ios' ? 'default' : 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
