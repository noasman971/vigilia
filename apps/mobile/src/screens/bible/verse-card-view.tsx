import type { Ref } from 'react';
import Svg, { Image, Rect, Text } from 'react-native-svg';
import { FONT } from '../../theme/typography';
import {
  CARD_BIBLE_SIZE,
  CARD_CREDIT_SIZE,
  CARD_CROSS_SIZE,
  CARD_LOOKS,
  CARD_SIZE,
  type CardLayout,
  type CardLook,
} from './verse-card';

const FRAMES = {
  day: require('../../../assets/images/verset-jour.png') as number,
  night: require('../../../assets/images/verset-nuit.png') as number,
} as const;

type VerseCardViewProps = {
  readonly ref?: Ref<Svg>;
  readonly layout: CardLayout;
  readonly look: CardLook;
  /** « Saint Jean 1, 14 ». */
  readonly name: string;
  readonly bible: string;
  /** Hauteur à l'écran, en dp ; l'image envoyée a toujours sa taille entière. */
  readonly height: number;
};

/** L'image d'un passage, telle qu'elle part. */
export function VerseCardView({ ref, layout, look, name, bible, height }: VerseCardViewProps) {
  const { width: fullWidth, height: fullHeight } = CARD_SIZE;
  const { text, accent, soft, ground } = CARD_LOOKS[look];
  const middle = fullWidth / 2;
  return (
    <Svg
      ref={ref}
      width={(height * fullWidth) / fullHeight}
      height={height}
      viewBox={`0 0 ${fullWidth} ${fullHeight}`}
    >
      <Rect width={fullWidth} height={fullHeight} fill={ground} />
      <Image href={FRAMES[look]} width={fullWidth} height={fullHeight} />
      <Text
        x={middle}
        y={layout.crossY}
        textAnchor="middle"
        fill={accent}
        fontFamily={FONT.signs}
        fontSize={CARD_CROSS_SIZE}
      >
        ✠
      </Text>
      {layout.lines.map((line) => (
        <Text
          key={line.y}
          x={middle}
          y={line.y}
          textAnchor="middle"
          fill={text}
          fontFamily={FONT.display}
          fontSize={layout.textSize}
        >
          {line.text}
        </Text>
      ))}
      <Text
        x={middle}
        y={layout.nameY}
        textAnchor="middle"
        fill={accent}
        fontFamily={FONT.display}
        fontSize={layout.nameSize}
      >
        {name}
      </Text>
      <Text
        x={middle}
        y={layout.bibleY}
        textAnchor="middle"
        fill={soft}
        fontFamily={FONT.text}
        fontSize={CARD_BIBLE_SIZE}
      >
        {bible}
      </Text>
      {layout.credit.map((line) => (
        <Text
          key={line.y}
          x={middle}
          y={line.y}
          textAnchor="middle"
          fill={soft}
          fontFamily={FONT.text}
          fontSize={CARD_CREDIT_SIZE}
        >
          {line.text}
        </Text>
      ))}
    </Svg>
  );
}
