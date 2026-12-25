// Fuseau du téléphone simulé. Node relit `TZ` à chaque changement (les tests tournent dans un processus à part).

/** Fait un calcul comme si le téléphone était dans ce fuseau, puis remet celui du poste. */
export function inTimeZone<Result>(zone: string, compute: () => Result): Result {
  const previous = process.env.TZ;
  process.env.TZ = zone;
  try {
    return compute();
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
}
