import { useRouter } from 'expo-router';
import { SearchLink } from '../../ui/search-link';

/** Champ en haut de « Livres » et de « Pères de l'Église » : il cherche dans tous les livres. */
export function BookSearchLink() {
  const router = useRouter();
  return (
    <SearchLink
      label="Chercher dans les livres"
      hint="Un mot, un titre, un auteur"
      onPress={() => router.navigate('/livres/recherche')}
    />
  );
}
