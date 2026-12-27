import { useDevotions } from '../companion/use-texts';
import { CompanionSearchScreen } from '../screens/search/companion-search-screen';
import { SearchScreen } from '../screens/search/search-screen';

/** Avec les textes de la bibliothèque, on cherche dans toute l'app ; sans eux, dans le latin de la messe. */
export default function SearchRoute() {
  const devotions = useDevotions();
  return devotions === null ? <SearchScreen /> : <CompanionSearchScreen devotions={devotions} />;
}
