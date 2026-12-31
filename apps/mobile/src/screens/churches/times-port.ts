/** Seul fichier de l'app qui parle à un serveur, en lecture : l'API publique de Confessio, et nos horaires des paroisses. */

const PATIENCE_MS = 15_000;
/** Une page plus grosse n'est pas un horaire. */
const MOST_LETTERS = 3_000_000;

/**
 * Lit une page.
 * @param signal Arrêt demandé : l'écran s'est fermé.
 * @returns `null` : hors ligne, erreur, trop long, trop gros ou arrêté.
 */
export async function askTimes(address: string, signal: AbortSignal): Promise<string | null> {
  if (signal.aborted) return null;
  const own = new AbortController();
  const stop = () => own.abort();
  const timer = setTimeout(stop, PATIENCE_MS);
  signal.addEventListener('abort', stop);
  try {
    const response = await fetch(address, {
      headers: { accept: 'application/json' },
      credentials: 'omit',
      signal: own.signal,
    });
    if (!response.ok || Number(response.headers.get('content-length') ?? 0) > MOST_LETTERS) return null;
    const text = await response.text();
    return text.length > MOST_LETTERS ? null : text;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
