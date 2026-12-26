import { useRouter } from 'expo-router';
import { SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';

/** « Pour commencer » : ce qu'on ouvre le plus, tant que rien n'est écrit. */
export function SearchStart() {
  const router = useRouter();
  return (
    <>
      <SectionTitle>Pour commencer</SectionTitle>
      <RowGroup>
        <Row title="Le chapelet" onPress={() => router.navigate('/chapelet')} />
        <Row
          title="Complies"
          // Revient aux onglets : les empiler une seconde fois garderait deux pages de lecture.
          onPress={() => router.dismissTo({ pathname: '/office', params: { heure: 'complies' } })}
        />
        <Row title="L’évangile du jour" onPress={() => router.navigate('/evangile')} />
        <Row title="Prières" onPress={() => router.dismissTo('/prieres')} />
      </RowGroup>
    </>
  );
}
