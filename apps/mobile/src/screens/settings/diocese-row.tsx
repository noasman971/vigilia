import { useRouter } from 'expo-router';
import { findChosenDiocese } from '../../dioceses/canon-people';
import { readDioceses } from '../../dioceses/diocese-library';
import { useLibrary } from '../../library/library-context';
import { useToday } from '../../liturgy/use-today';
import { useSettings } from '../../preferences/settings-context';
import { Row } from '../../ui/rows';
import { describeDiocese } from './diocese-words';

/** « Diocèse » : celui dont le canon nomme l'évêque, et le chemin pour en changer. */
export function DioceseRow() {
  const router = useRouter();
  const { settings } = useSettings();
  const diocese = findChosenDiocese(readDioceses(useLibrary()), settings.dioceseId);
  return (
    <Row
      title="Diocèse"
      text={describeDiocese(diocese, useToday())}
      onPress={() => router.navigate('/diocese')}
    />
  );
}
