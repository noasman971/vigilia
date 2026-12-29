/** Thème en cours : couleurs, réglage du téléphone et mouvement, pour tous les composants. */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useReducedMotionSetting } from '../accessibility/use-reduced-motion-setting';
import {
  describeScreenShape,
  selectScreenMargins,
  type ScreenMargins,
  type ScreenShape,
} from '../layout/screen-shape';
import { useSafeWindow } from '../layout/use-safe-window';
import { useSettings } from '../preferences/settings-context';
import { COLORS, DURATION, type ThemeColors, type ThemeName } from './tokens';

export type AppTheme = {
  readonly name: ThemeName;
  readonly colors: ThemeColors;
  readonly shape: ScreenShape;
  readonly margins: ScreenMargins;
  /** Durées ; toutes à 0 si le mouvement est réduit, par le téléphone ou par le réglage. */
  readonly duration: Readonly<Record<keyof typeof DURATION, number>>;
};

const STILL = { short: 0, medium: 0, page: 0, slow: 0 } as const;

const AppThemeContext = createContext<AppTheme | null>(null);

/** Thème résolu : « Système » suit le téléphone, clair ou sombre ; « Église » ne se choisit qu'à la main. */
export function resolveThemeName(choice: ThemeName | 'system', isPhoneDark: boolean): ThemeName {
  if (choice !== 'system') return choice;
  return isPhoneDark ? 'dark' : 'light';
}

export function AppThemeProvider({ children }: { readonly children: ReactNode }) {
  const { settings } = useSettings();
  const phoneScheme = useColorScheme();
  const { width, height, fontScale } = useSafeWindow();
  const isPhoneStill = useReducedMotionSetting();
  const name = resolveThemeName(settings.theme, phoneScheme === 'dark');
  const isStill = isPhoneStill || settings.reduceMotion;
  const theme = useMemo(() => {
    const shape = describeScreenShape({ width, height, fontScale }, settings.prayerSize);
    const margins = selectScreenMargins(shape);
    return { name, colors: COLORS[name], shape, margins, duration: isStill ? STILL : DURATION };
  }, [name, width, height, fontScale, settings.prayerSize, isStill]);
  return <AppThemeContext.Provider value={theme}>{children}</AppThemeContext.Provider>;
}

/** Thème en cours. */
export function useAppTheme(): AppTheme {
  const theme = useContext(AppThemeContext);
  if (theme === null) throw new Error('useAppTheme : AppThemeProvider manque au-dessus de ce composant.');
  return theme;
}
