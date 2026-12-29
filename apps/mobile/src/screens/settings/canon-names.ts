/** Noms du pape et de l'évêque au canon : saisie, et état écrit en toutes lettres. Pur. */
import { cleanName, type AppSettings, type NameForms } from '../../preferences/settings.ts';

/**
 * État d'un nom, en une phrase. Il faut les deux formes : l'app n'en tire jamais une de l'autre, car un nom
 * décliné par elle serait un latin inventé.
 */
export function describeNameState(forms: NameForms): string {
  const accusative = cleanName(forms.accusative);
  const ablative = cleanName(forms.ablative);
  if (accusative === '' && ablative === '') return 'Aucun nom saisi : le texte garde « N. ».';
  if (accusative === '') return 'Il manque l’accusatif : le texte garde « N. ».';
  if (ablative === '') return 'Il manque l’ablatif : le texte garde « N. ».';
  return `Au canon : « ${ablative} ».`;
}

const readCanonName = ({ accusative, ablative }: NameForms): string =>
  cleanName(accusative) === '' || cleanName(ablative) === '' ? 'N.' : cleanName(ablative);

/** « Pape : Leone, évêque : N. » : ce que le canon dira. */
export const describeCanonNames = ({
  popeName,
  bishopName,
}: Pick<AppSettings, 'popeName' | 'bishopName'>): string =>
  `Pape : ${readCanonName(popeName)}, évêque : ${readCanonName(bishopName)}`;
