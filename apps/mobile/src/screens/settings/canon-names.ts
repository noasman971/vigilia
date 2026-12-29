/** Noms du pape et de l'évêque au canon : saisie, et état écrit en toutes lettres. Pur. */
import type { CanonPeople } from '../../dioceses/canon-people.ts';
import { cleanName, isReigningPope, REIGNING_POPE, type NameForms } from '../../preferences/settings.ts';

/**
 * État d'un nom, en une phrase. Il faut les deux formes : l'app n'en tire jamais une de l'autre, car un nom
 * décliné par elle serait un latin inventé. En français, elle ne nomme que le pape régnant.
 */
export function describeNameState(key: 'popeName' | 'bishopName', forms: NameForms): string {
  const accusative = cleanName(forms.accusative);
  const ablative = cleanName(forms.ablative);
  if (accusative === '' && ablative === '') return 'Aucun nom saisi : le texte garde « N. ».';
  if (accusative === '') return 'Il manque l’accusatif : le texte garde « N. ».';
  if (ablative === '') return 'Il manque l’ablatif : le texte garde « N. ».';
  if (key === 'popeName' && isReigningPope({ accusative, ablative }))
    return `Au canon : « ${ablative} », et « ${REIGNING_POPE.french} » en français.`;
  return `Au canon, en latin : « ${ablative} ». Le français garde « N. ».`;
}

/** L'évêque du diocèse, quand aucun nom n'est saisi à la main. */
export function describeDioceseBishop({ bishopName, bishopFrench }: CanonPeople): string | null {
  if (bishopFrench === null) return null;
  const french = `« ${bishopFrench} » en français`;
  return bishopName.ablative === ''
    ? `Au canon : ${french}. Le latin garde « N. ».`
    : `Au canon : « ${bishopName.ablative} », et ${french}.`;
}

const readCanonName = ({ accusative, ablative }: NameForms): string =>
  cleanName(accusative) === '' || cleanName(ablative) === '' ? 'N.' : cleanName(ablative);

/** « Pape : Leone, évêque : N. en latin, Benoît en français » : ce que le canon dira. */
export function describeCanonNames({
  popeName,
  bishopName,
  bishopFrench,
}: Pick<CanonPeople, 'popeName' | 'bishopName' | 'bishopFrench'>): string {
  const bishop = readCanonName(bishopName);
  const french = bishop === 'N.' && bishopFrench !== null ? ` en latin, ${bishopFrench} en français` : '';
  return `Pape : ${readCanonName(popeName)}, évêque : ${bishop}${french}`;
}
