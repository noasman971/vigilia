import type { NativeIntent } from 'expo-router';
import { formatResumeAddress, isAppRoot } from '../navigation/launch-address';
import { takeLaunchResume } from '../navigation/launch-resume';

/**
 * Le routeur demande ici où ouvrir l'app, avant tout rendu. Ouverte par son icône, elle va droit à la messe, à
 * l'office ou au chapelet quitté depuis moins de trois heures : Aujourd'hui ne paraît pas, même une image. Un lien garde
 * son écran.
 */
export const redirectSystemPath: NativeIntent['redirectSystemPath'] = ({ path, initial }) => {
  if (!initial) return path;
  const resumed = takeLaunchResume();
  return resumed !== null && isAppRoot(path) ? formatResumeAddress(resumed) : path;
};
