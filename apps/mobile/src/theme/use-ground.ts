import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { useAppTheme } from './app-theme';
import { describeDayGround, describeSectionGround, type Ground, type SectionInk } from './day-palette';

/** Bandeau à la couleur du jour, dans le thème en cours. */
export function useDayGround(color: LiturgicalColor | null): Ground {
  const { name, colors } = useAppTheme();
  return describeDayGround(color, name, colors);
}

/** Bandeau à la couleur d'une partie de l'app, dans le thème en cours. */
export function useSectionGround(section: SectionInk): Ground {
  const { name, colors } = useAppTheme();
  return describeSectionGround(section, name, colors);
}
