import type { ReactNode } from 'react';
import { ScrollPage } from '../ui/page';
import { ListeningPanel } from './listening-panel';
import { ReadAloudProvider } from './read-aloud-context';
import type { Listening } from './use-listening';

type ListenedPageProps = {
  readonly listening: Listening;
  readonly header: ReactNode;
  /** Boutons du bas de la page ; les commandes de l'écoute se posent dessous. */
  readonly footer?: ReactNode;
  readonly children: ReactNode;
};

/** Page posée sur les onglets, dont le texte s'écoute : la phrase lue y est marquée, et la page la suit. */
export function ListenedPage({ listening, header, footer, children }: ListenedPageProps) {
  const { readKey, follow, commands, scroll } = listening;
  return (
    <ReadAloudProvider {...{ readKey, follow, commands }}>
      <ScrollPage
        bottom="alone"
        header={header}
        scroll={scroll}
        footer={
          <>
            {footer}
            <ListeningPanel hasTabsBelow listening={listening} />
          </>
        }
      >
        {children}
      </ScrollPage>
    </ReadAloudProvider>
  );
}
