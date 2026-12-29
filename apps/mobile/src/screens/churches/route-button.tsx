import { Linking, Platform } from 'react-native';
import type { Church } from '../../churches/church-types';
import { writeRouteLink } from '../../churches/route-link';
import { say } from '../../ui/brief-notice';
import { ChurchButton } from './church-buttons';

/** Itinéraire dans l'app de cartes du téléphone, celle que la personne a choisie. */
export function RouteButton({ church }: { readonly church: Church }) {
  const open = () =>
    Linking.openURL(writeRouteLink(church, Platform.OS)).catch(() =>
      say('Ce téléphone n’a pas d’app de cartes.'),
    );
  return <ChurchButton isMain label="Itinéraire" onPress={() => void open()} />;
}
