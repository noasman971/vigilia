/** Une visite : peu de pages, les plus utiles d'abord, et ce qu'elles disent des confessions. */
import { dropWww, isSameSite } from './address.ts';
import { listDoubts } from './certainty.ts';
import { readDocumentLines } from './document-text.ts';
import { findMentions } from './mention-finder.ts';
import { confirmMentions, dropMentions, keepMentions } from './mention-store.ts';
import { isBulletin, isDocument, isParishList, rateLink } from './page-links.ts';
import { readLines, readLinks } from './page-text.ts';
import { isAtAddress, isInTown, keepParishes } from './parish-list.ts';
import { linkSite, type LinkOrigin } from './site-links.ts';
import { splitMention } from './split-mention.ts';
import { listSitePlaces, readNow, readSite, type Store } from './store.ts';
import { areSamePlaces, findNamedPlaces, findSubject, isUnder, LARGEST_GROUP, listNames } from './subject.ts';
import type { PageLink, PageLine, Site, SitePlace } from './types.ts';
import { decodePage, Visitor, type PageAnswer } from './visitor.ts';

/** Par visite. Sur le site d'un diocèse : les pages les plus anciennement lues d'abord, le reste les jours suivants. */
const MOST = { pages: 8, ownPages: 40, listPages: 12, bulletins: 2, minutes: 3 } as const;
/** Pause la plus longue pour un site qui demande de ralentir, en secondes. */
const LONGEST_PAUSE = 60;
/** L'annuaire d'un diocèse change peu : on le relit chaque mois. Un bulletin plus vieux ne dit plus rien. */
const DAYS = { list: 30, bulletin: 60 } as const;
const DAY_MS = 86_400_000;

export type VisitOptions = {
  /** Page ou courriel public, donné à chaque site visité. */
  readonly contact: string;
  readonly isLocal?: boolean;
  readonly report?: (line: string) => void;
};

export type VisitReport = {
  state: string;
  pages: number;
  published: number;
  uncertain: number;
  /** Nouvel hôte, si le site a déménagé. */
  movedTo?: string;
};

/** « www », barre finale : la même page. */
const describePage = (address: string): string => {
  const { host, pathname, search } = new URL(address);
  return `${dropWww(host)}${pathname.replace(/\/$/u, '')}${search}`;
};

const isHome = (address: string): boolean => /^[^/]+$/u.test(describePage(address));

type Judged = { readonly url: string; readonly isOld: boolean };

/** Suit un site pendant une visite. */
class Visit {
  private readonly store: Store;
  private readonly site: Site;
  private readonly visitor: Visitor;
  private readonly options: VisitOptions;
  private readonly seen = new Set<string>();
  private readonly ratings = new Map<string, number>();
  private readonly bulletins: string[] = [];
  private readonly deadline = Date.now() + MOST.minutes * 60_000;
  private places: readonly SitePlace[];
  readonly report: VisitReport = { state: 'ok', pages: 0, published: 0, uncertain: 0 };

  constructor(store: Store, site: Site, options: VisitOptions) {
    this.store = store;
    this.site = site;
    this.options = options;
    this.places = site.places;
    this.visitor = new Visitor({ ...options, host: site.host, pause: site.pause, deadline: this.deadline });
  }

  private get isWhole(): boolean {
    return !this.site.isDiocese && this.places.length <= LARGEST_GROUP;
  }

  private get hasTime(): boolean {
    return Date.now() < this.deadline;
  }

  private async read(url: string): Promise<PageAnswer> {
    this.seen.add(describePage(url));
    const known = this.store.find<{ etag: string; modified: string }>(
      "SELECT etag, modified FROM pages WHERE url = ? AND state = 'read'",
      url,
    );
    // Une page qui donne des liens se relit en entier : sans son texte, on ne saurait plus où aller.
    const givesLinks = url === this.site.start || this.places.some(({ page }) => page === url);
    let answer: PageAnswer;
    try {
      answer = await this.visitor.read(url, givesLinks ? undefined : known);
    } catch {
      answer = { state: 'lost', url };
    }
    this.report.pages++;
    this.options.report?.(`${answer.state}  ${url}`);
    return answer;
  }

  private keepPage(url: string, answer: PageAnswer): void {
    const [etag, modified] = answer.state === 'read' ? [answer.etag, answer.modified] : ['', ''];
    const state = answer.state === 'failed' ? `erreur ${answer.status}` : answer.state;
    this.store.run(
      `INSERT INTO pages VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (url) DO UPDATE SET
         etag = excluded.etag, modified = excluded.modified, read_at = excluded.read_at, state = excluded.state`,
      ...[url, this.site.host, etag, modified, readNow(), state],
    );
  }

  /** Juge ce que dit une page, avec le nom de l'église dont elle parle. */
  private keepLines({ url, isOld }: Judged, lines: readonly PageLine[]): void {
    const isGroup = this.isWhole && !areSamePlaces(this.places);
    const isPlace = (line: string) => isGroup && findNamedPlaces(this.places, line).length > 0;
    const found = findMentions(lines, isPlace);
    const shared = isGroup ? found.flatMap((mention) => splitMention(mention, this.places)) : found;
    const mentions = shared.map((mention) => {
      const subject = findSubject({ ...this.site, places: this.places }, { ...mention, url });
      // L'annuaire se trompe parfois d'église : chez un diocèse, la page doit dire la ville, ou la rue.
      const isAbout = subject.some(
        ({ town, address }) => isInTown(town, lines) || isAtAddress(address, lines),
      );
      const doubts = listDoubts(mention, isDocument(url) ? this.site.start : url, listNames(subject));
      const certaintyDoubts = [
        ...doubts,
        ...(isOld ? ['document ancien'] : []),
        ...(this.site.isDiocese && !isAbout ? ['ni la ville ni la rue sur la page'] : []),
      ];
      this.report[certaintyDoubts.length === 0 ? 'published' : 'uncertain']++;
      return { ...mention, certaintyDoubts };
    });
    keepMentions(this.store, url, mentions);
  }

  /** Détache les églises que cette page ne situe pas à leur adresse. */
  private checkGuesses(url: string, lines: readonly PageLine[]): void {
    const wrong = this.places.filter(
      ({ page, isGuessed, address, town }) =>
        isGuessed &&
        (page === '' ? this.site.start : page) === url &&
        !(isInTown(town, lines) && isAtAddress(address, lines)),
    );
    if (wrong.length === 0) return;
    for (const { id } of wrong)
      this.store.run('DELETE FROM site_places WHERE host = ? AND place = ?', this.site.host, id);
    this.places = listSitePlaces(this.store, this.site.host);
  }

  private takeLinks(url: string, links: readonly PageLink[]): void {
    for (const link of links) {
      if (!isSameSite(new URL(link.url).host, this.site.host)) continue;
      if (isBulletin(link) && this.isWhole && !this.bulletins.includes(link.url))
        this.bulletins.push(link.url);
      const rating = rateLink(link);
      const isKnown = this.seen.has(describePage(link.url)) || this.ratings.has(link.url);
      const isOurs = this.isWhole || this.places.some(({ page }) => page !== '' && isUnder(link.url, page));
      if (rating === 0 || !isOurs || isKnown) continue;
      this.ratings.set(link.url, rating - (url === this.site.start ? 0 : 1));
    }
  }

  /** @returns faux : la visite s'arrête là. */
  private async takePage(url: string): Promise<boolean> {
    const answer = await this.read(url);
    if (url === this.site.start && answer.state === 'elsewhere') {
      const host = moveSite(this.store, this.site, answer.url);
      this.report.state = host === null ? 'renvoie ailleurs' : `déménagé : ${host}`;
      if (host !== null) this.report.movedTo = host;
      return false;
    }
    if (this.visitor.isLeaving) throw new Error('robots.txt illisible (renvoie ailleurs)');
    if (answer.state === 'failed' && (answer.status === 429 || answer.status === 503)) {
      // Le site demande de ralentir : on s'arrête, et on ira deux fois moins vite.
      this.store.run(
        'UPDATE sites SET pause = min(?, pause * 2) WHERE host = ?',
        LONGEST_PAUSE,
        this.site.host,
      );
      throw new Error('le site demande de ralentir');
    }
    await this.takeAnswer(url, answer);
    return true;
  }

  private async takeAnswer(url: string, answer: PageAnswer): Promise<void> {
    if (answer.state === 'unchanged') return void confirmMentions(this.store, url);
    this.keepPage(url, answer);
    // Une page disparue peut aussi renvoyer à l'accueil du site.
    const isGone =
      (answer.state === 'failed' && [404, 410].includes(answer.status)) ||
      (answer.state === 'read' && isHome(answer.url) && !isHome(url));
    if (isGone || answer.state === 'forbidden') return void dropMentions(this.store, url);
    if (answer.state !== 'read') return;
    if (answer.type.includes('pdf') || isDocument(url)) return this.takeDocument(url, answer);
    if (!/html|^$/u.test(answer.type)) return;
    const html = decodePage(answer.bytes, answer.type);
    const lines = readLines(html);
    this.checkGuesses(url, lines);
    this.keepLines({ url, isOld: false }, lines);
    this.takeLinks(url, readLinks(html, answer.url));
  }

  private async takeDocument(url: string, { bytes, modified }: Extract<PageAnswer, { state: 'read' }>) {
    const age = modified === '' ? Infinity : Date.now() - Date.parse(modified);
    this.keepLines({ url, isOld: !(age < DAYS.bulletin * DAY_MS) }, await readDocumentLines(bytes));
  }

  /** Lit la liste des paroisses d'un diocèse, et retrouve la page ou le site de chacune. */
  private async readParishList(): Promise<void> {
    const queue = [this.site.start];
    const links: PageLink[] = [];
    for (let count = 0; count < MOST.listPages && queue.length > 0 && this.hasTime; count++) {
      const url = queue.shift() as string;
      const answer = await this.read(url);
      if (this.visitor.isLeaving || answer.state !== 'read' || !/html/u.test(answer.type)) continue;
      const own = readLinks(decodePage(answer.bytes, answer.type), answer.url);
      links.push(...own);
      for (const link of own)
        if (
          isParishList(link) &&
          isSameSite(new URL(link.url).host, this.site.host) &&
          !this.seen.has(describePage(link.url)) &&
          !queue.includes(link.url)
        )
          queue.push(link.url);
    }
    keepParishes(this.store, this.site.host, links);
    this.places = listSitePlaces(this.store, this.site.host);
  }

  /** Pages connues : l'accueil, celle de chaque église, et celles où l'on avait trouvé des horaires. */
  private listFirstPages(): string[] {
    const readAt = (url: string) =>
      this.store.find<{ read_at: string }>('SELECT read_at FROM pages WHERE url = ?', url)?.read_at ?? '';
    const own = [
      ...new Set(this.places.filter(({ page, isWanted }) => isWanted && page !== '').map(({ page }) => page)),
    ]
      .map((page) => ({ page, at: readAt(page) }))
      .sort((one, other) => one.at.localeCompare(other.at))
      .slice(0, MOST.ownPages)
      .map(({ page }) => page);
    const useful = this.store
      .list<{ page: string }>(
        'SELECT DISTINCT m.page FROM mentions m JOIN pages p ON p.url = m.page WHERE p.host = ? AND m.is_present',
        this.site.host,
      )
      .map(({ page }) => page)
      .filter((page) => !isDocument(page) && (this.isWhole || own.some((one) => isUnder(page, one))));
    return [...new Set([...(this.isWhole ? [this.site.start] : []), ...own, ...useful])];
  }

  private async readPages(): Promise<void> {
    const first = this.listFirstPages();
    for (const [at, url] of first.entries()) this.ratings.set(url, 1_000_000 - at);
    const most = Math.max(MOST.pages, first.length + (this.isWhole ? 2 : 10)) + this.report.pages;
    while (this.report.pages < most && this.hasTime) {
      const [next] = [...this.ratings].sort((one, other) => other[1] - one[1]);
      if (next === undefined) break;
      this.ratings.delete(next[0]);
      if (!this.seen.has(describePage(next[0])) || first.includes(next[0]))
        if (!(await this.takePage(next[0]))) return;
    }
    await this.readBulletins();
  }

  /** Les deux premiers bulletins que le site met en avant ; ceux d'avant sortent. */
  private async readBulletins(): Promise<void> {
    const current = this.bulletins.slice(0, MOST.bulletins);
    for (const url of current) if (this.hasTime) await this.takePage(url);
    const old = this.store
      .list<{ page: string }>(
        'SELECT DISTINCT m.page FROM mentions m JOIN pages p ON p.url = m.page WHERE p.host = ? AND m.is_present',
        this.site.host,
      )
      .filter(({ page }) => isDocument(page) && !current.includes(page));
    for (const { page } of old) dropMentions(this.store, page);
  }

  async run(): Promise<VisitReport> {
    try {
      await this.visitor.prepare(this.site.start);
      if (!this.isWhole && isListOld(this.store, this.site.host)) await this.readParishList();
      await this.readPages();
    } catch (error) {
      this.report.state = error instanceof Error ? error.message : String(error);
    }
    this.store.run(
      'UPDATE sites SET visited_at = ?, state = ? WHERE host = ?',
      ...[readNow(), this.report.state, this.site.host],
    );
    return this.report;
  }
}

const isListOld = (store: Store, host: string): boolean =>
  (store.find<{ listed_at: string }>('SELECT listed_at FROM sites WHERE host = ?', host)?.listed_at ?? '') <
  new Date(Date.now() - DAYS.list * DAY_MS).toISOString();

/** Un site qui a changé d'adresse : ses églises le suivent, sauf vers un réseau social. @returns le nouvel hôte. */
function moveSite(store: Store, { host, places }: Site, url: string): string | null {
  const whole = places.filter(({ page }) => page === '');
  if (whole.length === 0 || places.length > LARGEST_GROUP) return null;
  let next: string | null = null;
  for (const { id } of whole) {
    const origin = store.find<{ origin: LinkOrigin }>(
      'SELECT origin FROM site_places WHERE host = ? AND place = ?',
      ...[host, id],
    )?.origin;
    const moved = linkSite(store, id, url, origin ?? 'ember');
    if (moved === null || moved === host) return null;
    store.run('DELETE FROM site_places WHERE host = ? AND place = ?', host, id);
    next = moved;
  }
  return next;
}

/** Visite un site. Une panne, un refus ou une demande de ralentir se disent dans `state`, sans arrêter la tournée. */
export function visitSite(store: Store, host: string, options: VisitOptions): Promise<VisitReport> {
  const site = readSite(store, host);
  if (site === null) throw new Error('site inconnu');
  if (site.refusedAt !== '') throw new Error(`${host} : la paroisse a refusé, aucune visite`);
  if (options.contact === '') throw new Error('Un contact public est obligatoire : HORAIRES_CONTACT.');
  return new Visit(store, site, options).run();
}
