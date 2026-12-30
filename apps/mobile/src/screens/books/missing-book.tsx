import { useBookLibraryState } from '../../library/library-context';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { InstallNotice, isInstallStopped, type NoticeWords } from '../installation/install-notice';

const WORDS: NoticeWords = {
  installing: 'Les livres s’installent sur votre téléphone.',
  noSpace: 'Il manque de la place pour installer les livres.',
  failed: 'Les livres n’ont pas pu être installés.',
};

/** Livres en cours d'installation, ou arrêtés. */
export function BooksNotice() {
  const { state, retry } = useBookLibraryState();
  return <InstallNotice state={state} retry={retry} words={WORDS} />;
}

/** Livre ou chapitre absent : l'app le dit, et ne montre rien d'autre à la place. Pas encore installé, il n'est pas absent. */
export function MissingBook({ children }: { readonly children: string }) {
  const { state } = useBookLibraryState();
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Livres" />}>
      {isInstallStopped(state) ? (
        <BooksNotice />
      ) : (
        <PageText>{state.status === 'installing' ? WORDS.installing : children}</PageText>
      )}
    </ScrollPage>
  );
}

export const MISSING = {
  book: 'Ce livre n’est pas dans cette version de l’app.',
  chapter: 'Ce chapitre n’est pas dans ce livre.',
} as const;
