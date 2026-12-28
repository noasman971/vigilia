import type { JSX } from 'react';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { OmissionLine, PreviousVersionRow } from '../../reading/page-lines';
import type { HourScreenBlock } from './hour-blocks';
import { HourEngraving } from './hour-engraving';
import { HourHeadingView } from './hour-heading-view';
import { HourPartTitle, HourTextTitle } from './hour-titles';

/** Rend un bloc de la page. Fonction du module : la même à chaque rendu, sinon tous les blocs se redessinent. */
export function renderHourBlock(block: HourScreenBlock): JSX.Element {
  switch (block.kind) {
    case 'previousVersion':
      return <PreviousVersionRow />;
    case 'hourHeading':
      return <HourHeadingView heading={block.heading} />;
    case 'partTitle':
      return <HourPartTitle block={block} />;
    case 'heading':
      return <HourTextTitle block={block} />;
    case 'engraving':
      return <HourEngraving block={block} />;
    case 'omission':
      return <OmissionLine block={block} />;
    default:
      return <PrayerBlockView block={block} />;
  }
}
