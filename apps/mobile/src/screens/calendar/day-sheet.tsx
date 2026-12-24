import { BottomSheet } from '../../ui/bottom-sheet';
import type { CalendarDay } from './calendar-days';
import { DayDetail } from './day-detail';
import { FAILED_DAY_TEXT, MISSING_TITLE_TEXT } from './day-words';

type DaySheetProps = {
  readonly day: CalendarDay;
  readonly visible: boolean;
  readonly onClose: () => void;
};

/** Titre de la feuille : le titre latin du jour, ou la phrase qui dit pourquoi il manque. */
function readSheetTitle({ view }: CalendarDay): { readonly text: string; readonly language: 'fr' | 'la' } {
  if (view === null) return { text: FAILED_DAY_TEXT, language: 'fr' };
  if (view.title === '') return { text: MISSING_TITLE_TEXT, language: 'fr' };
  return { text: view.title, language: 'la' };
}

/** Feuille d'un jour de la liste. */
export function DaySheet({ day, visible, onClose }: DaySheetProps) {
  const title = readSheetTitle(day);
  return (
    <BottomSheet
      visible={visible}
      title={title.text}
      titleLanguage={title.language}
      variant="tall"
      onClose={onClose}
    >
      <DayDetail day={day} hasTitle={false} onLeave={onClose} />
    </BottomSheet>
  );
}
