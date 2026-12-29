/** Qui le canon nomme : le pape, et l'évêque du lieu. Pur. */
import type { StoredBishop, StoredDiocese } from '@vigilia/content-schema';
import { cleanName, type AppSettings, type NameForms } from '../preferences/settings.ts';
import { findBishop } from './diocese-library.ts';

const NO_NAME: NameForms = { accusative: '', ablative: '' };

export type CanonPeople = {
  readonly popeName: NameForms;
  /** Vide : le latin garde « N. ». */
  readonly bishopName: NameForms;
  /** Prénom français de l'évêque ; `null` : le français garde « N. ». */
  readonly bishopFrench: string | null;
};

/** Diocèse gardé dans les réglages, s'il est dans cette bibliothèque. */
export const findChosenDiocese = (
  dioceses: readonly StoredDiocese[],
  dioceseId: string | null,
): StoredDiocese | null => dioceses.find(({ id }) => id === dioceseId) ?? null;

/** Vrai : un nom est saisi à la main, même à moitié. Il passe avant celui du diocèse. */
export const isTyped = ({ accusative, ablative }: NameForms): boolean =>
  cleanName(accusative) !== '' || cleanName(ablative) !== '';

type NameSettings = Pick<AppSettings, 'popeName' | 'bishopName' | 'dioceseId'>;

/** Évêque du diocèse gardé, en place ce jour-là. */
export function findChosenBishop(
  { dioceseId }: Pick<NameSettings, 'dioceseId'>,
  dioceses: readonly StoredDiocese[],
  today: string,
): StoredBishop | null {
  const diocese = findChosenDiocese(dioceses, dioceseId);
  return diocese === null ? null : findBishop(diocese, today);
}

/**
 * Un nom saisi à la main l'emporte, et n'a pas de forme française. Sinon, l'évêque du diocèse : son prénom français, et son prénom
 * latin s'il a été relu.
 */
export function resolveCanonPeople(
  settings: NameSettings,
  dioceses: readonly StoredDiocese[],
  today: string,
): CanonPeople {
  const { popeName, bishopName } = settings;
  if (isTyped(bishopName)) return { popeName, bishopName, bishopFrench: null };
  const bishop = findChosenBishop(settings, dioceses, today);
  return { popeName, bishopName: bishop?.latin ?? NO_NAME, bishopFrench: bishop?.french ?? null };
}
