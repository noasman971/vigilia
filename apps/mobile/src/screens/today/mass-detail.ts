/** Ligne sous « Messe du jour », un jour ordinaire : Gloria, Credo, préface. */
import type { ComposedMass, PlannedMass } from '@vigilia/liturgy-engine';
import { hasGloriaInCollect } from '../../liturgy/moved-gloria.ts';
import { readPrefaceTitle } from '../../liturgy/preface-title.ts';

/** Préface nommée en français, ou par son titre latin tel que la base le donne. */
export type PrefaceName = { readonly text: string; readonly language: 'fr' | 'la' };

export type MassDetail = {
  /** « Sans Gloria ni Credo ». */
  readonly chants: string;
  readonly preface: PrefaceName | null;
};

/**
 * Noms français de la maquette. Une autre préface garde son titre latin : aucun nom français n'est écrit ici
 * sans relecture.
 */
const FRENCH_PREFACES: Readonly<Record<string, string>> = {
  Communis: 'préface commune',
  Nat: 'préface de Noël',
  Maria: 'préface de la Vierge',
};

function describeChants(gloria: boolean, credo: boolean): string {
  if (gloria) return credo ? 'Gloria et Credo' : 'Gloria, sans Credo';
  return credo ? 'Credo, sans Gloria' : 'Sans Gloria ni Credo';
}

function namePreface(key: string | null, mass: ComposedMass): PrefaceName | null {
  const french = key === null ? undefined : FRENCH_PREFACES[key];
  if (french !== undefined) return { text: french, language: 'fr' };
  const latin = readPrefaceTitle(mass);
  return latin === null ? null : { text: latin, language: 'la' };
}

/**
 * Ce que la messe a de particulier, en une ligne.
 * @returns `null` si le plan n'en dit rien (texte continu du Vendredi et du Samedi saints).
 */
export function describeMassDetail(
  plan: Pick<PlannedMass, 'gloria' | 'credo' | 'preface'>,
  mass: ComposedMass,
): MassDetail | null {
  if (plan.gloria === null || plan.credo === null) return null;
  // Le plan ne parle que de la place ordinaire du Gloria.
  const gloria = plan.gloria || hasGloriaInCollect(mass);
  return { chants: describeChants(gloria, plan.credo), preface: namePreface(plan.preface, mass) };
}
