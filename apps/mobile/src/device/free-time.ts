/**
 * Rendre la main au milieu d'un long travail, et le reprendre dès que le téléphone est libre.
 *
 * `setTimeout(…, 0)` attend l'image suivante (React Native 0.88, Android et iOS) : un travail coupé en tranches de 8 ms dormait
 * ainsi plus de la moitié du temps. Le temps libre, lui, commence tout de suite, et passe après les gestes et les rendus qui
 * attendent.
 */

/** Lance `run` quand rien de plus pressé n'attend. @returns De quoi y renoncer. */
export function whenFree(run: () => void): () => void {
  // Les tests, dans Node, n'ont pas de temps libre.
  if (typeof requestIdleCallback !== 'function') {
    const timer = setTimeout(run, 0);
    return () => clearTimeout(timer);
  }
  const handle = requestIdleCallback(() => run());
  return () => cancelIdleCallback(handle);
}

/** À attendre entre deux tranches d'un calcul. */
export const waitForFreeTime = (): Promise<void> => new Promise((resolve) => void whenFree(resolve));
