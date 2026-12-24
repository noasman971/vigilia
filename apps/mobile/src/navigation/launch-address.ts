/** Adresses du lancement. Pur. */

/** Adresses d'une app ouverte par son icône : l'app installée (`vigilia:`), Expo Go (`exp:`), ou rien. */
const ROOT_PATTERNS: readonly RegExp[] = [/^\/?$/, /^vigilia:\/*$/, /^exps?:\/\/[^/]+(?:\/(?:--\/?)?)?$/];

/** Vrai si une adresse de lancement ne mène à aucun écran : l'app a été ouverte par son icône. */
export function isAppRoot(address: string): boolean {
  const [path = ''] = address.split(/[?#]/);
  return ROOT_PATTERNS.some((pattern) => pattern.test(path));
}

/** Adresse d'une messe dans l'app. */
export const formatMassAddress = ({
  date,
  massNumber,
}: {
  readonly date: string;
  readonly massNumber: number;
}): string => `/messe?date=${date}&messe=${massNumber}`;
