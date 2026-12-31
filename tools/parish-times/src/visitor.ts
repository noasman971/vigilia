/**
 * Lit les pages d'un site : une à la fois, avec une pause entre deux, jamais hors du site ni contre son robots.txt. La vitesse de la
 * tournée vient du nombre de sites visités ensemble (`round.ts`).
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { isSameSite } from './address.ts';
import { isAllowed, NO_RULE, readRobots, type Robots } from './robots.ts';

const NAME = 'VigiliaHoraires';
/** Pause la plus courte entre deux pages d'un même site, en secondes. */
export const SHORTEST_PAUSE = 2;
const LIMITS = { bytes: 3_000_000, documentBytes: 12_000_000, redirections: 5, timeoutMs: 30_000 } as const;

/** Le programme se nomme, avec un moyen de le joindre. */
export const nameAgent = (contact: string): string => `${NAME}/1.0 (+${contact})`;

const INTERNAL_V4 =
  /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^(22[4-9]|2[3-5]\d)\./u;
const INTERNAL_V6 = /^(::1?$|f[cd]|fe[89ab]|::ffff:)/iu;
const isInternal = (address: string): boolean => INTERNAL_V4.test(address) || INTERNAL_V6.test(address);

/** « Réessayez » : le service de noms est débordé, le site n'y est pour rien. */
async function findAddresses(name: string, tries = 4): Promise<{ readonly address: string }[]> {
  try {
    return await lookup(name, { all: true });
  } catch (error) {
    if (tries <= 1 || !(error instanceof Error && 'code' in error && error.code === 'EAI_AGAIN')) throw error;
    await new Promise((resolve) => setTimeout(resolve, 3000));
    return findAddresses(name, tries - 1);
  }
}

/** Une page ne peut pas mener l'outil vers une machine du réseau où il tourne. */
async function refuseInternal({ hostname }: URL): Promise<void> {
  const name = hostname.replace(/^\[|\]$/gu, '');
  const addresses = isIP(name) ? [{ address: name }] : await findAddresses(name);
  if (addresses.length === 0 || addresses.some(({ address }) => isInternal(address)))
    throw new Error('adresse interne refusée');
}

export type PageAnswer =
  | {
      readonly state: 'read';
      readonly url: string;
      readonly type: string;
      readonly bytes: Uint8Array;
      readonly etag: string;
      readonly modified: string;
    }
  | { readonly state: 'unchanged' | 'elsewhere' | 'forbidden' | 'too-big' | 'lost'; readonly url: string }
  | { readonly state: 'failed'; readonly url: string; readonly status: number };

export type KnownPage = { readonly etag: string; readonly modified: string };

export type VisitorOptions = {
  readonly host: string;
  readonly contact: string;
  readonly pause: number;
  /** Moment où la visite doit finir ; un site qui demande une pause plus longue est laissé. */
  readonly deadline?: number;
  /** Seulement pour les tests : autorise cette machine, et une pause plus courte. */
  readonly isLocal?: boolean;
};

const isRedirection = ({ status, headers }: Response): boolean =>
  status >= 300 && status < 400 && status !== 304 && headers.has('location');

async function readBytes(response: Response, most: number): Promise<Uint8Array | null> {
  const chunks: Uint8Array[] = [];
  let count = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    count += chunk.length;
    if (count > most) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Texte d'une page, dans le jeu de caractères qu'elle annonce. */
export function decodePage(bytes: Uint8Array, type: string): string {
  const start = Buffer.from(bytes.subarray(0, 2048)).toString('latin1');
  const name =
    /charset=["']?([\w-]+)/iu.exec(type)?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/iu.exec(start)?.[1] ??
    'utf-8';
  try {
    return new TextDecoder(name).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

export class Visitor {
  private readonly options: VisitorOptions;
  private robots: Robots | null = null;
  private pause: number;
  private lastRequest = 0;
  /** Vrai : robots.txt mène à un autre site. On ne lit que l'accueil, pour savoir où il a déménagé. */
  isLeaving = false;

  constructor(options: VisitorOptions) {
    this.options = options;
    this.pause = options.isLocal === true ? options.pause : Math.max(SHORTEST_PAUSE, options.pause);
  }

  get secondsBetweenPages(): number {
    return this.pause;
  }

  private async send(url: URL, headers: Readonly<Record<string, string>>): Promise<Response> {
    if (this.options.isLocal !== true) await refuseInternal(url);
    const wait = this.lastRequest + this.pause * 1000 - Date.now();
    if (Date.now() + Math.max(0, wait) > (this.options.deadline ?? Infinity)) throw new Error('temps écoulé');
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      return await fetch(url, {
        redirect: 'manual',
        headers: { 'user-agent': nameAgent(this.options.contact), ...headers },
        signal: AbortSignal.timeout(LIMITS.timeoutMs),
      });
    } finally {
      this.lastRequest = Date.now();
    }
  }

  private async answer(response: Response, url: string): Promise<PageAnswer> {
    if (response.status === 304) return { state: 'unchanged', url };
    if (!response.ok) {
      await response.body?.cancel();
      return { state: 'failed', url, status: response.status };
    }
    const type = (response.headers.get('content-type') ?? '').toLowerCase();
    const bytes = await readBytes(response, type.includes('pdf') ? LIMITS.documentBytes : LIMITS.bytes);
    if (bytes === null) return { state: 'too-big', url };
    const { headers } = response;
    return {
      ...{ state: 'read', url, type, bytes },
      ...{ etag: headers.get('etag') ?? '', modified: headers.get('last-modified') ?? '' },
    };
  }

  private async follow(address: string, headers: Readonly<Record<string, string>>): Promise<PageAnswer> {
    let url = new URL(address);
    for (let step = 0; step < LIMITS.redirections; step++) {
      if (!/^https?:$/u.test(url.protocol) || !isSameSite(url.host, this.options.host))
        return { state: 'elsewhere', url: url.href };
      if (this.robots !== null && !isAllowed(this.robots, url.pathname + url.search))
        return { state: 'forbidden', url: url.href };
      const response = await this.send(url, headers);
      if (!isRedirection(response)) return this.answer(response, url.href);
      await response.body?.cancel();
      url = new URL(response.headers.get('location') ?? '', url);
    }
    return { state: 'lost', url: address };
  }

  /** Lit robots.txt. Sans réponse claire du site, on s'abstient : seule une absence franche (4xx) vaut permission. */
  async prepare(start: string): Promise<void> {
    const answer = await this.follow(new URL('/robots.txt', start).href, { accept: 'text/plain' });
    if (answer.state === 'read') this.robots = readRobots(decodePage(answer.bytes, answer.type), NAME);
    else if (answer.state === 'elsewhere') {
      this.robots = NO_RULE;
      this.isLeaving = true;
    } else if (
      answer.state === 'failed' &&
      answer.status >= 400 &&
      answer.status < 500 &&
      answer.status !== 429
    )
      this.robots = NO_RULE;
    else
      throw new Error(`robots.txt illisible (${answer.state === 'failed' ? answer.status : answer.state})`);
    this.pause = Math.max(this.pause, this.robots.delay);
  }

  read(url: string, known?: KnownPage): Promise<PageAnswer> {
    if (this.robots === null) throw new Error('robots.txt n’a pas été lu');
    return this.follow(url, {
      accept: 'text/html,application/xhtml+xml,application/pdf',
      ...(known === undefined || known.etag === '' ? {} : { 'if-none-match': known.etag }),
      ...(known === undefined || known.modified === '' ? {} : { 'if-modified-since': known.modified }),
    });
  }
}
