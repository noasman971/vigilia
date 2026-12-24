import { useAppTheme } from '../theme/app-theme';
import { FONT, resolveTypeSize } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { NATURE_WORDS } from './display-blocks';

/** Petites capitales : un peu agrandies et espacées, pour rester aussi lisibles que le reste. */
const SMALL_CAPS = { sizeRatio: 1.1, letterSpacingEm: 0.04 } as const;

/** Le mot « propre », en rouge, ou « ordinaire » : d'où vient le texte qui suit. */
export function NatureWord({ nature }: { readonly nature: 'proper' | 'ordinary' }) {
  const { shape } = useAppTheme();
  const fontSize = resolveTypeSize('small', shape.fontScale, shape.width).fontSize * SMALL_CAPS.sizeRatio;
  return (
    <AppText
      type="small"
      family={FONT.text}
      tone={nature === 'proper' ? 'rubric' : 'inkSoft'}
      style={{ fontSize, letterSpacing: fontSize * SMALL_CAPS.letterSpacingEm, fontVariant: ['small-caps'] }}
    >
      {NATURE_WORDS[nature]}
    </AppText>
  );
}
