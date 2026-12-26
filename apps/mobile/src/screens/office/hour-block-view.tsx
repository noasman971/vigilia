import type { JSX } from 'react';
import { StyleSheet } from 'react-native';
import type { TranslationChoice } from '../../preferences/settings';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { OmissionLine, PreviousVersionRow, SourceLink, TranslationNote } from '../../reading/page-lines';
import { SPACE } from '../../theme/tokens';
import { PillButton } from '../../ui/pills';
import { useHourActions } from './hour-actions';
import type { HourScreenBlock } from './hour-blocks';
import { useHourChoice } from './hour-choice';
import { HourEngraving } from './hour-engraving';
import { HourHeadingView } from './hour-heading-view';
import type { HourAddress } from './hour-place';
import { HourPartTitle, HourTextTitle } from './hour-titles';
import { nameHour } from './hours';

/** Rend un bloc de la page. Fonction du module : la même à chaque rendu, sinon tous les blocs se redessinent. */
export function renderHourBlock(block: HourScreenBlock): JSX.Element {
  switch (block.kind) {
    case 'previousVersion':
      return <PreviousVersionRow />;
    case 'hourHeading':
      return <HourHeadingView heading={block.heading} />;
    case 'translationNote':
      return <HourTranslationNote language={block.language} />;
    case 'partTitle':
      return <HourPartTitle block={block} />;
    case 'heading':
      return <HourTextTitle block={block} />;
    case 'engraving':
      return <HourEngraving block={block} />;
    case 'omission':
      return <OmissionLine block={block} />;
    case 'source':
      return <HourSourceLink partId={block.partId} title={block.title} />;
    case 'nextHour':
      return <NextHourButton address={block.address} />;
    default:
      return <PrayerBlockView block={block} />;
  }
}

/** Traduction demandée, mais absente. */
function HourTranslationNote({ language }: { readonly language: TranslationChoice }) {
  const { showLatinOnly } = useHourActions();
  return <TranslationNote language={language} onShowLatinOnly={showLatinOnly} />;
}

function HourSourceLink({ partId, title }: { readonly partId: string; readonly title: string }) {
  const { openSource } = useHourActions();
  return <SourceLink title={title} onPress={() => openSource(partId)} />;
}

/** « Heure suivante : Laudes », même jour. */
function NextHourButton({ address }: { readonly address: HourAddress }) {
  const { goOn } = useHourChoice();
  return (
    <PillButton
      label={`Heure suivante : ${nameHour(address.hour)}`}
      onPress={() => goOn(address)}
      style={styles.nextHour}
    />
  );
}

const styles = StyleSheet.create({
  nextHour: { alignSelf: 'center', marginTop: SPACE[8] },
});
