import { useLibraryState } from '../../library/library-context';
import { InstallNotice, type NoticeWords } from '../installation/install-notice';

const WORDS: NoticeWords = {
  installing: 'Les Bibles s’installent sur votre téléphone.',
  noSpace: 'Il manque de la place pour installer les Bibles.',
  failed: 'Les Bibles n’ont pas pu être installées.',
};

/** Bibles en cours d'installation, ou arrêtées. Le psautier latin se lit dessous. */
export function LibraryNotice() {
  const { state, retry } = useLibraryState();
  return <InstallNotice state={state} retry={retry} words={WORDS} />;
}
