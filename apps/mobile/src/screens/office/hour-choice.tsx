/** Choix d'une autre heure, ou d'un autre jour, depuis la tête de la page ; et ce qui se dit d'une heure à venir. */
import type { OfficeHour } from '@vigilia/liturgy-engine';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useNoteChosenPage } from '../../accessibility/chosen-page';
import { preferences } from '../../preferences/store';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { findPlaceInHour, formatHourKey, type HourAddress } from './hour-place';
import { describeUnavailableHour, isAvailableHour, nameHour } from './hours';

export type HourChoice = {
  /** Va à une heure ; si l'app ne l'ouvre pas encore, une feuille le dit. */
  choose(address: HourAddress): void;
};

const HourChoiceContext = createContext<HourChoice | null>(null);

export function useHourChoice(): HourChoice {
  const choice = useContext(HourChoiceContext);
  if (choice === null) throw new Error('useHourChoice : HourChoiceProvider manque au-dessus de ce bloc.');
  return choice;
}

type HourChoiceProviderProps = {
  readonly shown: HourAddress;
  readonly onShow: (address: HourAddress) => void;
  readonly children: ReactNode;
};

/** À poser au-dessus de la page, qui change avec l'heure. */
export function HourChoiceProvider({ shown, onShow, children }: HourChoiceProviderProps) {
  const notePage = useNoteChosenPage();
  // L'heure reste nommée pendant que la feuille se ferme.
  const [missing, setMissing] = useState<{ readonly hour: OfficeHour; readonly isOpen: boolean } | null>(
    null,
  );
  const choose = (address: HourAddress) => {
    if (!isAvailableHour(address.hour)) {
      setMissing({ hour: address.hour, isOpen: true });
      return;
    }
    // L'heure déjà montrée ne change rien : le lecteur d'écran reste sur son bouton.
    if (formatHourKey(address) === formatHourKey(shown)) return;
    if (findPlaceInHour(preferences, address, new Date()) === null) notePage(formatHourKey(address));
    onShow(address);
  };
  return (
    <HourChoiceContext.Provider value={{ choose }}>
      {children}
      {missing !== null && (
        <BottomSheet
          visible={missing.isOpen}
          title={nameHour(missing.hour)}
          variant="tall"
          onClose={() => setMissing({ ...missing, isOpen: false })}
        >
          <AppText type="ui">{describeUnavailableHour(missing.hour)}</AppText>
        </BottomSheet>
      )}
    </HourChoiceContext.Provider>
  );
}
