import { useLocalSearchParams } from 'expo-router';
import { NovenaForm } from '../../screens/prayers/novena-form';
import { NovenaPage } from '../../screens/prayers/novena-page';

/** Adresse du formulaire : aucune neuvaine n'a cette clé. */
const NEW_NOVENA = 'nouvelle';

export default function NovenaRoute() {
  const { id, fete } = useLocalSearchParams<{ id: string; fete?: string }>();
  return id === NEW_NOVENA ? <NovenaForm feastDate={fete ?? null} /> : <NovenaPage novenaId={id} />;
}
