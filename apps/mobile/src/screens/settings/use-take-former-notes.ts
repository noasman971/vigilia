import { useContentState } from '../../content/content-context';
import { takeFormerNotes } from '../bible/use-bible-notes';

/**
 * Reprend les marques posées quand l'app n'avait que le psautier latin, comme le fait la Bible en s'ouvrant : avant une
 * sauvegarde, elles y entrent ; avant une restauration, elles ne reviennent pas ensuite se mêler à celles du fichier.
 */
export function useTakeFormerNotes(): () => void {
  const { state } = useContentState();
  return () => {
    if (state.status === 'ready') takeFormerNotes(state.content.texts);
  };
}
