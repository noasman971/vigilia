import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { NATURE_WORDS } from './display-blocks';

/** Le mot « propre », ou « ordinaire » : d'où vient le texte qui suit. */
export function NatureWord({ nature }: { readonly nature: 'proper' | 'ordinary' }) {
  return (
    <AppText type="small" family={FONT.textItalic} tone="inkSoft">
      {NATURE_WORDS[nature]}
    </AppText>
  );
}
