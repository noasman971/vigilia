import type { NativeIntent } from 'expo-router';
import { Platform } from 'react-native';
import { formatResumeAddress, isAppRoot, isTabResume } from '../navigation/launch-address';
import { leaveToHome, takeLaunchResume } from '../navigation/launch-resume';

/**
 * Le routeur demande ici où ouvrir l'app, avant tout rendu. Ouverte par un rappel touché, elle va à l'écran de ce rappel ;
 * par son icône, droit à la messe, à l'office ou au chapelet quitté depuis moins de trois heures : Aujourd'hui ne paraît
 * pas, même une image. Un lien garde son écran.
 *
 * Sur Android, la messe, l'office et la liste des prières passent par l'accueil, qui les rouvre sans se montrer : ce sont des onglets, et un onglet
 * ouvert d'emblée n'a rien derrière lui. Le bouton « Retour » du téléphone fermerait l'app. Le chapelet a déjà l'accueil
 * derrière lui (`anchor`), et l'iPhone n'a pas ce bouton.
 */
export const redirectSystemPath: NativeIntent['redirectSystemPath'] = ({ path, initial }) => {
  if (!initial) return path;
  const resumed = takeLaunchResume();
  if (resumed === null || (resumed.kind !== 'reminder' && !isAppRoot(path))) return path;
  if (Platform.OS === 'android' && isTabResume(resumed)) {
    leaveToHome(resumed);
    return isAppRoot(path) ? path : '/';
  }
  return formatResumeAddress(resumed);
};
