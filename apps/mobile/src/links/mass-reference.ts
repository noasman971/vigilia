/** Référence biblique au-dessus d'un texte de la messe : « Gal 4:1-7 ». Pur. */
import { readReferences, type ScriptureReference } from '@vigilia/text-markup';

/** Premier passage de cette référence, aux numéros de la Vulgate ; `null` : elle ne se lit pas avec certitude. */
export const readMassReference = (text: string): ScriptureReference | null =>
  readReferences(`(${text})`).read[0] ?? null;
