import { ReadingRow } from '../navigation/reading-row';
import { findNeighbourStep, findReadPlace } from '../reading/reading-marks';
import type { ReadingTab } from '../reading/reading-row-presence';
import type { ReadingController, ReadingMark } from '../reading/reading-types';
import type { ReadingPart } from './parts-list';
import { PartsSheet } from './parts-sheet';
import { SourceSheet } from './source-sheet';
import { TextSettingsSheet } from './text-settings-sheet';

/** Feuille ouverte. La partie dont on lit la source reste notée pendant que la feuille se ferme. */
export type OpenSheet = {
  readonly name: 'parts' | 'text' | 'source' | null;
  readonly sourcePartId: string | null;
};

type ReadingControlsProps = {
  /** Onglet de la page : sa rangée partage la ligne de la barre, téléphone couché. */
  readonly tab: ReadingTab;
  /** Titre de la feuille des parties : « Parties de la messe ». */
  readonly title: string;
  readonly parts: readonly ReadingPart[];
  /** Repères de la page entière. */
  readonly marks: readonly ReadingMark[];
  /** Repère de la ligne lue. */
  readonly markId: string | null;
  /** Attitude des fidèles à chaque repère, si la page la connaît. */
  readonly postures?: ReadonlyMap<string, string>;
  readonly returnTarget: ReadingMark | null;
  readonly sheet: OpenSheet;
  readonly onOpenSheet: (sheet: OpenSheet) => void;
  /** Donne un ordre à la page, dès qu'elle est entière. */
  readonly command: (run: (page: ReadingController) => void) => void;
};

/** Barre de lecture et feuilles d'une page de prière. */
export function ReadingControls(props: ReadingControlsProps) {
  const { tab, title, parts, marks, markId, postures, returnTarget, sheet, onOpenSheet, command } = props;
  const close = () => onOpenSheet({ ...sheet, name: null });
  const open = (name: OpenSheet['name']) => onOpenSheet({ name, sourcePartId: null });
  const comeBack =
    returnTarget === null
      ? null
      : { title: returnTarget.title, onPress: () => command((page) => page.goBack()) };
  const sourcePart = parts.find(({ id }) => id === sheet.sourcePartId);
  const previous = findNeighbourStep(marks, markId ?? '', -1);
  const next = findNeighbourStep(marks, markId ?? '', 1);
  return (
    <>
      <ReadingRow
        tab={tab}
        place={findReadPlace(marks, markId)}
        posture={markId === null ? null : (postures?.get(markId) ?? null)}
        nextTitle={next?.title}
        onPrevious={previous !== null ? () => command((page) => page.step(-1)) : null}
        onNext={next !== null ? () => command((page) => page.step(1)) : null}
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
        title={title}
        parts={parts}
        marks={marks}
        currentMarkId={markId}
        omittedWords={parts.find(({ isOmitted }) => isOmitted)?.omittedWords ?? ''}
        onJump={(id) => command((page) => page.jumpTo(id))}
        comeBack={comeBack}
      />
      <TextSettingsSheet tab={tab} visible={sheet.name === 'text'} onClose={close} />
      <SourceSheet
        visible={sheet.name === 'source'}
        onClose={close}
        sources={sourcePart?.sources ?? []}
        title={sourcePart?.title}
      />
    </>
  );
}
