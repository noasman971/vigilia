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

/** Travail d'une traite, en ms : moins qu'une image, même à 120 par seconde. */
const SLICE_MS = 8;

/** Avance un travail le temps d'une tranche. @returns Vrai s'il est fini. */
export function runSlice<Step>(steps: Iterator<Step, unknown>, onStep?: (step: Step) => void): boolean {
  const end = Date.now() + SLICE_MS;
  do {
    const step = steps.next();
    if (step.done === true) return true;
    onStep?.(step.value);
  } while (Date.now() < end);
  return false;
}

/**
 * Prépare d'avance ce qu'un écran demandera peut-être, tant que le téléphone est libre. Un échec se tait : rien n'est encore
 * demandé, et l'écran le dira s'il en a besoin. @returns De quoi abandonner.
 */
export function prepareWhenFree(steps: Iterator<unknown, unknown>): () => void {
  let giveUp = whenFree(work);
  function work() {
    try {
      if (!runSlice(steps)) giveUp = whenFree(work);
    } catch {
      // L'écran le dira.
    }
  }
  return () => giveUp();
}
