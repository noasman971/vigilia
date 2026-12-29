/**
 * Téléchargement lent et poli : une requête à la fois, une pause entre deux, et une attente plus longue après un refus.
 * Il se nomme par un nom générique : ni personne ni adresse.
 */
import { describeError } from '../errors.ts';

export const USER_AGENT = 'vigilia-content-builder';

/** Entre deux requêtes ; première attente après un échec, doublée à chaque fois ; délai d'une réponse. */
const PACE = { pauseMs: 250, retryMs: 5000, timeoutMs: 60_000, tries: 6 } as const;

export type PoliteRequest = {
  readonly url: string;
  /** Champs d'une requête POST, déjà écrits « a=b&c=d » ; sans eux, GET. */
  readonly body?: string;
  /** Délai de la réponse, si le serveur calcule longtemps. */
  readonly timeoutMs?: number;
};

export type PoliteClient = { readonly readJson: (request: PoliteRequest) => Promise<unknown> };

/** Lecture d'un très gros fichier, morceau par morceau. */
export type PoliteFileClient = {
  readonly readText: (url: string) => Promise<string>;
  /** `length` octets à partir de `from`. Un serveur qui enverrait tout le fichier est refusé avant de le recevoir. */
  readonly readBytes: (url: string, from: number, length: number) => Promise<Uint8Array>;
};

export type PoliteClientParts = {
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  readonly wait: (milliseconds: number) => Promise<void>;
  readonly report: (line: string) => void;
  /** Pause avant chaque requête ; plus longue pour un serveur qui calcule beaucoup. */
  readonly pauseMs: number;
};

const realParts: Omit<PoliteClientParts, 'report'> = {
  pauseMs: PACE.pauseMs,
  fetch: (url, init) => fetch(url, init),
  wait: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
};

/** Réponse à redemander plus tard : trop de demandes, ou serveur en peine. */
const isPassing = (status: number): boolean => status === 408 || status === 429 || status >= 500;

/** Attente que le serveur demande, en ms ; 0 : aucune. */
const readRetryAfter = (response: Response): number =>
  1000 * Math.max(0, Number(response.headers.get('retry-after')) || 0);

class PassingError extends Error {
  readonly delay: number;
  constructor(message: string, delay = 0) {
    super(message);
    this.delay = delay;
  }
}

/** Une demande, et comment lire sa réponse. */
type Question<T> = {
  readonly request: PoliteRequest;
  readonly headers: Readonly<Record<string, string>>;
  readonly read: (response: Response) => Promise<T>;
};

/** Refus qu'un nouvel essai ne changerait pas. */
class FinalError extends Error {}

async function ask<T>(
  { fetch: send }: PoliteClientParts,
  { request, headers, read }: Question<T>,
): Promise<T> {
  const { url, body, timeoutMs = PACE.timeoutMs } = request;
  let response: Response;
  try {
    response = await send(url, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'user-agent': USER_AGENT,
        ...headers,
        ...(body === undefined ? {} : { 'content-type': 'application/x-www-form-urlencoded' }),
      },
      ...(body === undefined ? {} : { body }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.ok) return await read(response);
  } catch (error) {
    if (error instanceof FinalError) throw error;
    throw new PassingError(describeError(error));
  }
  const reason = `réponse ${response.status}`;
  if (isPassing(response.status)) throw new PassingError(reason, readRetryAfter(response));
  throw new Error(`${url} : ${reason}.`);
}

const askJson = (request: PoliteRequest): Question<unknown> => ({
  request,
  headers: { accept: 'application/json' },
  read: async (response) => (await response.json()) as unknown,
});

const askText = (url: string): Question<string> => ({
  request: { url },
  headers: {},
  read: (response) => response.text(),
});

const askBytes = (url: string, from: number, length: number): Question<Uint8Array> => ({
  request: { url },
  headers: { range: `bytes=${from}-${from + length - 1}` },
  read: async (response) => {
    if (response.status !== 206) {
      await response.body?.cancel();
      throw new FinalError(`${url} : le serveur envoie le fichier entier au lieu d’un morceau.`);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length !== length) throw new Error(`${bytes.length} octets reçus sur ${length}`);
    return bytes;
  },
});

/** Client qui fait la queue : une demande n'est envoyée que quand la précédente a sa réponse. */
export function createPoliteClient(
  given: Pick<PoliteClientParts, 'report'> & Partial<PoliteClientParts>,
): PoliteClient & PoliteFileClient {
  const parts: PoliteClientParts = { ...realParts, ...given };
  let last: Promise<unknown> = Promise.resolve();
  const askUntilAnswered = async <T>(question: Question<T>): Promise<T> => {
    const { url } = question.request;
    for (let attempt = 1; ; attempt++) {
      await parts.wait(parts.pauseMs);
      try {
        return await ask(parts, question);
      } catch (error) {
        if (!(error instanceof PassingError)) throw error;
        if (attempt === PACE.tries) throw new Error(`${url} : ${error.message}.`, { cause: error });
        const delay = Math.max(error.delay, PACE.retryMs * 2 ** (attempt - 1));
        parts.report(`${error.message} : nouvel essai dans ${Math.round(delay / 1000)} s.`);
        await parts.wait(delay);
      }
    }
  };
  const queue = <T>(question: Question<T>): Promise<T> => {
    const answer = last.then(() => askUntilAnswered(question));
    last = answer.catch(() => undefined);
    return answer;
  };
  return {
    readJson: (request) => queue(askJson(request)),
    readText: (url) => queue(askText(url)),
    readBytes: (url, from, length) => queue(askBytes(url, from, length)),
  };
}
