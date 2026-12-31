import { RoundButton } from '../ui/pills';
import type { Listening } from './use-listening';

const nameButton = ({ isOpen, startsHere }: Listening): string => {
  if (!isOpen) return 'Écouter';
  return startsHere ? 'Écouter à partir d’ici' : 'Écouter depuis le début';
};

/** « Écouter », dans l'en-tête d'une page. Sans voix pour ce texte (le latin, le plus souvent), pas de bouton. */
export function ListenButton({ listening }: { readonly listening: Listening }) {
  if (!listening.canListen) return null;
  return <RoundButton icon="listen" label={nameButton(listening)} onPress={listening.start} />;
}
