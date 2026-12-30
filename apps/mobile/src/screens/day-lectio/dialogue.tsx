import { DropCapParagraph } from '../../prayer-text/drop-cap-paragraph';
import { PrayerBlock } from '../../prayer-text/prayer-block';
import { RUN_STYLES } from '../../prayer-text/runs';
import { TextColumn } from '../bible/chapter-text';

/** Le dialogue avec le Christ, ouvert par une lettrine. Le lecteur d'écran le dit d'un trait. */
export function Dialogue({ text }: { readonly text: string }) {
  return (
    <TextColumn>
      <PrayerBlock spoken={text} language="fr">
        <DropCapParagraph runs={[{ ...RUN_STYLES.text, text }]} cap={{ lines: 2, tone: 'dropCap' }} />
      </PrayerBlock>
    </TextColumn>
  );
}
