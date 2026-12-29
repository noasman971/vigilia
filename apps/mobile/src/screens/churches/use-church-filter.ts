import { useMemo, useState } from 'react';
import { NO_FILTER, switchTraditional, type ChurchFilter } from '../../churches/church-filter';
import { changeDiary, useDiary } from '../../companion/use-diary';

export type FilterChoice = {
  readonly filter: ChurchFilter;
  readonly change: (filter: ChurchFilter) => void;
  readonly setTraditional: (isOn: boolean) => void;
  readonly clear: () => void;
};

/** Filtres en cours. « Messe traditionnelle » reste d'une fois à l'autre : l'accueil et le rappel s'en servent aussi. */
export function useChurchFilter(): FilterChoice {
  const { onlyTraditional } = useDiary();
  const [own, setOwn] = useState(NO_FILTER);
  const filter = useMemo(() => ({ ...own, onlyTraditional }), [own, onlyTraditional]);
  const setTraditional = (isOn: boolean) => {
    setOwn(switchTraditional(filter, isOn));
    changeDiary((diary) => ({ ...diary, onlyTraditional: isOn }));
  };
  const clear = () => {
    setOwn(NO_FILTER);
    changeDiary((diary) => ({ ...diary, onlyTraditional: false }));
  };
  return { filter, change: setOwn, setTraditional, clear };
}
