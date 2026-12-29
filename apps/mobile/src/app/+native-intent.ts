import type { NativeIntent } from 'expo-router';
import { Platform } from 'react-native';
import { formatResumeAddress, isAppRoot } from '../navigation/launch-address';
import { leaveToHome, takeLaunchResume } from '../navigation/launch-resume';

/**
 * Le routeur demande ici où ouvrir l'app, avant tout rendu. Ouverte par son icône, elle va droit à la messe, à
 * l'office ou au chapelet quitté depuis moins de trois heures : Aujourd'hui ne paraît pas, même une image. Un lien garde
 * son écran.
 *
 * Sur Android, la messe et l'office passent par l'accueil, qui les rouvre sans se montrer : ce sont des onglets, et un onglet
 * ouvert d'emblée n'a rien derrière lui. Le bouton « Retour » du téléphone fermerait l'app. Le chapelet a déjà l'accueil
 * derrière lui (`anchor`), et l'iPhone n'a pas ce bouton.
 */
export const redirectSystemPath: NativeIntent['redirectSystemPath'] = ({ path, initial }) => {
  if (!initial) return path;
  const resumed = takeLaunchResume();
  if (resumed === null || !isAppRoot(path)) return path;
  const isTab = resumed.kind === 'mass' || resumed.kind === 'office';
  if (Platform.OS === 'android' && isTab) {
    leaveToHome(resumed);
    return path;
  }
  return formatResumeAddress(resumed);
};
