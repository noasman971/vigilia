import { useLibraryState } from '../../library/library-context';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';

const INSTALLING = 'Les livres s’installent sur votre téléphone.';

/** Livre ou chapitre absent : l'app le dit, et ne montre rien d'autre à la place. Pendant l'installation, il n'est pas absent. */
export function MissingBook({ children }: { readonly children: string }) {
  const { state } = useLibraryState();
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Livres" />}>
      <PageText>{state.status === 'installing' ? INSTALLING : children}</PageText>
    </ScrollPage>
  );
}

export const MISSING = {
  book: 'Ce livre n’est pas dans cette version de l’app.',
  chapter: 'Ce chapitre n’est pas dans ce livre.',
} as const;
