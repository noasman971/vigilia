/** Polices servies par le site : Cormorant et EB Garamond. Absentes, le système donne les siennes. */
import { findFile, type SiteContent } from '../content/site-content.ts';

/** Famille, fichier, graisse, style : les cinq formes dont se sert le site. */
const FACES = [
  ['Cormorant', 'Cormorant_500Medium.ttf', 500, 'normal'],
  ['Cormorant', 'Cormorant_600SemiBold.ttf', 600, 'normal'],
  ['EB Garamond', 'EBGaramond_400Regular.ttf', 400, 'normal'],
  ['EB Garamond', 'EBGaramond_400Regular_Italic.ttf', 400, 'italic'],
  ['EB Garamond', 'EBGaramond_600SemiBold.ttf', 600, 'normal'],
] as const;

/** Règles `@font-face` des polices présentes. */
export const buildFontFaces = (content: SiteContent): string =>
  FACES.map(([family, file, weight, style]) => {
    const url = findFile(content, `polices/${file}`);
    return url === null
      ? ''
      : `@font-face{font-family:"${family}";src:url("${url}") format("truetype");font-weight:${weight};font-style:${style};font-display:swap}`;
  }).join('');

/** Vrai si le site sert ses polices. */
export const hasFonts = (content: SiteContent): boolean => buildFontFaces(content) !== '';
