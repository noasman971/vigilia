import type { JSX } from 'react';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { OmissionLine, PageNote, PreviousVersionRow } from '../../reading/page-lines';
import { MassReference } from '../links/mass-reference';
import { CompanionBlockView } from './companion-block-view';
import type { MassScreenBlock } from './mass-blocks';
import { MassEngraving } from './mass-engraving';
import { MassHeadingView } from './mass-heading-view';
import { MassPartHeading } from './mass-part-heading';

/** Rend un bloc de la page. Fonction du module : la même à chaque rendu, sinon 300 blocs se redessinent. */
export function renderMassBlock(block: MassScreenBlock): JSX.Element {
  switch (block.kind) {
    case 'previousVersion':
      return <PreviousVersionRow />;
    case 'massHeading':
      return <MassHeadingView heading={block.heading} />;
    case 'liturgicalActionNote':
      return <PageNote text="Ce jour-là, l’action liturgique tient lieu de l’ordinaire de la messe." />;
    case 'partTitle':
      return <MassPartHeading block={block} />;
    case 'engraving':
      return <MassEngraving block={block} />;
    case 'omission':
      return <OmissionLine block={block} />;
    case 'french':
    case 'posture':
    case 'gesture':
    case 'explanation':
    case 'frenchRubric':
    case 'serverCue':
    case 'addedPrayer':
      return <CompanionBlockView block={block} />;
    case 'reference':
      return <MassReference block={block} />;
    default:
      return <PrayerBlockView block={block} />;
  }
}
