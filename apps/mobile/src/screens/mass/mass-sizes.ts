/** Titres de la messe (maquette C), selon la place. Pur. */
import type { ScreenShape } from '../../layout/screen-shape.ts';
import type { TypeSize } from '../../theme/typography.ts';
import { resolveTitleSize, type TitleFit } from '../../ui/title-size.ts';

type Shape = Pick<ScreenShape, 'width' | 'fontScale' | 'isTablet'>;

const TABLET_HEADER_TITLE: TypeSize = { size: 60, widthShare: 0.11, leading: 1.04 };

/** Titre au-dessus du choix d'une messe : sur un téléphone, la taille `mass` de l'interface. */
export const resolveHeaderTitle = (shape: Shape, fit: TitleFit) =>
  resolveTitleSize('mass', shape, fit, shape.isTablet ? TABLET_HEADER_TITLE : undefined);
