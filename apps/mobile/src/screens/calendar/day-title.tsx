import type { TypeName } from '../../theme/typography';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { MISSING_TITLE_TEXT } from './day-words';

type DayTitleProps = {
  readonly title: string;
  /** `block` : titre d'un grand jour, ou du jour choisi. */
  readonly type: Extract<TypeName, 'ui' | 'block'>;
  readonly heading?: boolean;
};

/** Titre latin d'un jour, tel que la base le donne. Absent, il se dit en français. */
export function DayTitle({ title, type, heading = false }: DayTitleProps) {
  const isMissing = title === '';
  return (
    <AppText
      type={type}
      family={type === 'block' ? FONT.titleSemiBold : FONT.textMedium}
      language={isMissing ? 'fr' : 'la'}
      heading={heading}
    >
      {isMissing ? MISSING_TITLE_TEXT : title}
    </AppText>
  );
}
