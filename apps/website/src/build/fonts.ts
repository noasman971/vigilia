/** Police servie par le site : EB Garamond, celle de l'app. Absente, le système donne la sienne. */
import { findFile, type SiteContent } from '../content/site-content.ts';

const FAMILY = 'EB Garamond';

/** Les quatre formes dont se sert le site. */
export const FACES = [
  { family: FAMILY, file: 'EBGaramond_400Regular.ttf', weight: 400, style: 'normal' },
  { family: FAMILY, file: 'EBGaramond_400Regular_Italic.ttf', weight: 400, style: 'italic' },
  { family: FAMILY, file: 'EBGaramond_500Medium.ttf', weight: 500, style: 'normal' },
  { family: FAMILY, file: 'EBGaramond_600SemiBold.ttf', weight: 600, style: 'normal' },
] as const;

/** Licence de la police, servie avec elle. */
export const FONT_LICENSE_FILE = 'OFL-eb-garamond.txt';

/** Règles `@font-face` des polices présentes. */
export const buildFontFaces = (content: SiteContent): string =>
  FACES.map(({ family, file, weight, style }) => {
    const url = findFile(content, `polices/${file}`);
    return url === null
      ? ''
      : `@font-face{font-family:"${family}";src:url("${url}") format("truetype");font-weight:${weight};font-style:${style};font-display:swap}`;
  }).join('');

/** Vrai si le site sert ses polices. */
export const hasFonts = (content: SiteContent): boolean => buildFontFaces(content) !== '';
