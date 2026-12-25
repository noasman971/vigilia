import { useNavigation, useRouter } from 'expo-router';

/** « Retour » : l'écran d'avant. Ouvert par un lien, un écran peut n'avoir rien derrière lui : l'accueil alors. */
export function useGoBack(): () => void {
  const router = useRouter();
  const navigation = useNavigation();
  return () => {
    // Un second appui, pendant que l'écran part, reculerait d'un écran de trop.
    if (!navigation.isFocused()) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
}
