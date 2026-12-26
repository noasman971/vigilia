import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { announce } from '../../accessibility/announce';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { readNumberParam, readPsalmParam } from './bible-address';
import { BibleHeader } from './bible-header';
import { hasBookmark, keepLastPsalm, toggleBookmark } from './bible-notes';
import { BibleOptionsSheet } from './bible-options-sheet';
import { PsalmPage } from './psalm-page';
import { PsalmSheet } from './psalm-sheet';
import { namePsalm } from './psalter';
import { changeBibleNotes, useBibleNotes } from './use-bible-notes';

type BibleParams = { psaume?: string | string[]; verset?: string | string[] };

/** Onglet « Bible » : le psautier latin, au psaume demandé, ou au dernier ouvert. */
export function BibleScreen() {
  const router = useRouter();
  const { settings } = useSettings();
  const { psaume, verset } = useLocalSearchParams<BibleParams>();
  const notes = useBibleNotes();
  const [sheet, setSheet] = useState<'psalms' | 'options' | null>(null);
  const psalm = readPsalmParam(psaume) ?? notes.lastPsalm;
  const verse = readNumberParam(verset);
  useScreenAwake(settings.keepAwake, 'bible');
  useEffect(() => void changeBibleNotes((current) => keepLastPsalm(current, psalm)), [psalm]);

  const closeSheet = () => setSheet(null);
  const open = (next: number) => {
    closeSheet();
    router.setParams({ psaume: String(next), verset: undefined });
    announce(namePsalm(next));
  };
  return (
    <>
      <PsalmPage
        key={`${psalm}, ${verse ?? ''}`}
        psalm={psalm}
        verse={verse}
        onOpen={open}
        header={
          <BibleHeader
            psalm={psalm}
            isBookmarked={hasBookmark(notes, psalm)}
            onSearch={() => router.navigate('/bible/recherche')}
            onOptions={() => setSheet('options')}
            onChoosePsalm={() => setSheet('psalms')}
            onBookmark={() => changeBibleNotes((current) => toggleBookmark(current, psalm, Date.now()))}
          />
        }
      />
      <PsalmSheet visible={sheet === 'psalms'} psalm={psalm} onChoose={open} onClose={closeSheet} />
      <BibleOptionsSheet
        visible={sheet === 'options'}
        onClose={closeSheet}
        onKeptVerses={() => {
          closeSheet();
          router.navigate('/bible/versets');
        }}
      />
    </>
  );
}
