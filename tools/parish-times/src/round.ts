/** La tournée : beaucoup de sites à la fois, mais peu de pages par site, et une seule à la fois sur chacun. */
import { lookup } from 'node:dns/promises';
import type { Store } from './store.ts';
import { visitSite, type VisitOptions, type VisitReport } from './visit.ts';

/** Une visite par jour ; vingt heures, pour qu'une tournée quotidienne ne saute pas un jour. */
const HOURS = 20;
/** Sites visités en même temps, et par serveur : bien des paroisses partagent le même hébergeur. */
const TOGETHER = 150;
const PER_SERVER = 2;

export type RoundOptions = VisitOptions & {
  readonly hours?: number;
  readonly together?: number;
  readonly perServer?: number;
  /** Minutes : la tournée s'arrête là, et reprend au même endroit la fois d'après. */
  readonly budget?: number;
  readonly findServer?: (host: string) => Promise<string>;
};

/** Les sites utiles, les plus anciennement vus d'abord : ceux où au moins une église cherche encore ses confessions. */
export const listDueSites = (store: Store, before: string): string[] =>
  store
    .list<{ host: string }>(
      `SELECT s.host FROM sites s JOIN site_places x ON x.host = s.host JOIN places p ON p.id = x.place
       WHERE s.refused_at = '' AND s.visited_at < ? AND p.is_wanted GROUP BY s.host ORDER BY s.visited_at, s.host`,
      before,
    )
    .map(({ host }) => host);

async function findAddress(host: string): Promise<string> {
  try {
    return (await lookup(new URL(`http://${host}`).hostname)).address;
  } catch {
    return host;
  }
}

class Round {
  private readonly store: Store;
  private readonly options: RoundOptions;
  private readonly queue: string[];
  private readonly load = new Map<string, number>();
  private readonly servers = new Map<string, string>();
  private readonly running = new Set<Promise<void>>();
  private readonly deadline: number;
  readonly reports = new Map<string, VisitReport>();

  constructor(store: Store, options: RoundOptions) {
    this.store = store;
    this.options = options;
    this.queue = listDueSites(
      store,
      new Date(Date.now() - (options.hours ?? HOURS) * 3_600_000).toISOString(),
    );
    this.deadline = Date.now() + (options.budget ?? Infinity) * 60_000;
  }

  private async findServer(host: string): Promise<string> {
    const known = this.servers.get(host) ?? (await (this.options.findServer ?? findAddress)(host));
    this.servers.set(host, known);
    return known;
  }

  private changeLoad(server: string, change: number): void {
    this.load.set(server, (this.load.get(server) ?? 0) + change);
  }

  private async visit(host: string, server: string): Promise<void> {
    this.changeLoad(server, 1);
    let report: VisitReport;
    try {
      report = await visitSite(this.store, host, this.options);
    } catch (error) {
      report = {
        state: error instanceof Error ? error.message : String(error),
        pages: 0,
        published: 0,
        uncertain: 0,
      };
    }
    this.reports.set(host, report);
    this.changeLoad(server, -1);
    const next = report.movedTo;
    if (next !== undefined && !this.reports.has(next) && !this.queue.includes(next)) this.queue.push(next);
    this.options.report?.(`fini ${host} : ${report.state}`);
  }

  /** Lance les premiers sites dont le serveur est libre. */
  private async fill(): Promise<void> {
    for (let at = 0; at < this.queue.length && this.running.size < (this.options.together ?? TOGETHER);) {
      const host = this.queue[at] as string;
      const server = await this.findServer(host);
      if ((this.load.get(server) ?? 0) >= (this.options.perServer ?? PER_SERVER)) {
        at++;
        continue;
      }
      this.queue.splice(at, 1);
      const visit = this.visit(host, server).finally(() => this.running.delete(visit));
      this.running.add(visit);
    }
  }

  async run(): Promise<ReadonlyMap<string, VisitReport>> {
    for (;;) {
      if (Date.now() < this.deadline) await this.fill();
      if (this.running.size === 0) return this.reports;
      await Promise.race(this.running);
    }
  }
}

export function visitAll(store: Store, options: RoundOptions): Promise<ReadonlyMap<string, VisitReport>> {
  if (options.contact === '') throw new Error('Un contact public est obligatoire : HORAIRES_CONTACT.');
  return new Round(store, options).run();
}
