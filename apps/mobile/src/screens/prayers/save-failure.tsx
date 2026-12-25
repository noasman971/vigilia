import { useState } from 'react';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { AppText } from '../../ui/app-text';
import { NOVENA_TEXTS } from './novena-words';

/** Écritures que le téléphone a refusées, depuis la dernière qu'il a acceptée. */
export function useSaveFailures() {
  const [count, setCount] = useState(0);
  return {
    count,
    /** Note le résultat d'une écriture. */
    report: (isSaved: boolean) => setCount(isSaved ? 0 : count + 1),
    forget: () => setCount(0),
  };
}

/**
 * Dit que le téléphone a refusé d'écrire ; rien tant qu'il accepte. Refaite à chaque refus : la même phrase s'entend
 * alors de nouveau.
 */
export function SaveFailure({ count }: { readonly count: number }) {
  const sentence = count === 0 ? null : NOVENA_TEXTS.notSaved;
  return (
    <SpokenStatus key={count} sentence={sentence} isNews>
      {sentence !== null && <AppText type="ui">{sentence}</AppText>}
    </SpokenStatus>
  );
}
