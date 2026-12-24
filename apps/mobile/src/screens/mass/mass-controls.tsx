import { ReadingRow } from '../../navigation/reading-row';
import { findNeighbourPart, findReadPlace } from '../../reading/reading-marks';
import type { ReadingController, ReadingMark } from '../../reading/reading-types';
import { PartsSheet } from '../../sheets/parts-sheet';
import { SourceSheet } from '../../sheets/source-sheet';
import { TextSettingsSheet } from '../../sheets/text-settings-sheet';
import type { MassHeading } from './mass-heading';
import type { MassPagePart } from './mass-page';

/** Feuille ouverte. La partie dont on lit la source reste notée pendant que la feuille se ferme. */
export type OpenSheet = {
  readonly name: 'parts' | 'text' | 'source' | null;
  readonly sourcePartId: string | null;
};

type MassControlsProps = {
  readonly heading: MassHeading;
  readonly parts: readonly MassPagePart[];
  /** Repères de la page entière. */
  readonly marks: readonly ReadingMark[];
  /** Repère de la ligne lue. */
  readonly markId: string | null;
  readonly returnTarget: ReadingMark | null;
  readonly sheet: OpenSheet;
  readonly onOpenSheet: (sheet: OpenSheet) => void;
  /** Donne un ordre à la page, dès qu'elle est entière. */
  readonly command: (run: (page: ReadingController) => void) => void;
};

/** Rangée de lecture et feuilles de la messe. */
export function MassControls(props: MassControlsProps) {
  const { heading, parts, marks, markId, returnTarget, sheet, onOpenSheet, command } = props;
  const close = () => onOpenSheet({ ...sheet, name: null });
  const open = (name: OpenSheet['name']) => onOpenSheet({ name, sourcePartId: null });
  const comeBack =
    returnTarget === null
      ? null
      : { title: returnTarget.title, onPress: () => command((page) => page.goBack()) };
  const sourcePart = parts.find(({ id }) => id === sheet.sourcePartId);
  const hasPart = (direction: -1 | 1) => findNeighbourPart(marks, markId ?? '', direction) !== null;
  return (
    <>
      <ReadingRow
        place={findReadPlace(marks, markId)}
        onPrevious={hasPart(-1) ? () => command((page) => page.step(-1)) : null}
        onNext={hasPart(1) ? () => command((page) => page.step(1)) : null}
        onOpenParts={() => open('parts')}
        onOpenTextSettings={() => {
          // La ligne lue se note avant le premier réglage : la feuille ouverte, la page ne défile plus.
          command((page) => page.captureAnchor());
          open('text');
        }}
        comeBack={comeBack}
      />
      <PartsSheet
        visible={sheet.name === 'parts'}
        onClose={close}
        title="Parties de la messe"
        parts={parts}
        marks={marks}
        currentMarkId={markId}
        omittedWords={parts.find(({ isOmitted }) => isOmitted)?.omittedWords ?? ''}
        color={heading.lampColor}
        onJump={(id) => command((page) => page.jumpTo(id))}
        comeBack={comeBack}
      />
      <TextSettingsSheet visible={sheet.name === 'text'} onClose={close} />
      <SourceSheet
        visible={sheet.name === 'source'}
        onClose={close}
        sources={sourcePart?.sources ?? []}
        title={sourcePart?.title}
      />
    </>
  );
}
