/** robots.txt, selon la RFC 9309 : la règle la plus longue l'emporte, et « Allow » gagne à égalité. Pur. */

type Rule = { readonly isAllowed: boolean; readonly path: string };
export type Robots = { readonly rules: readonly Rule[]; /** Secondes. */ readonly delay: number };
export const NO_RULE: Robots = { rules: [], delay: 0 };

type Group = { readonly agents: string[]; readonly rules: Rule[]; delay: number; isClosed: boolean };

function readGroups(text: string): Group[] {
  const groups: Group[] = [];
  for (const line of text.split(/\r\n|\r|\n/u)) {
    const match = /^\s*([A-Za-z-]+)\s*:\s*(.*?)\s*$/u.exec(line.replace(/#.*$/u, ''));
    if (match === null) continue;
    const [key, value] = [(match[1] ?? '').toLowerCase(), match[2] ?? ''];
    let group = groups.at(-1);
    if (key === 'user-agent') {
      if (group === undefined || group.isClosed) {
        group = { agents: [], rules: [], delay: 0, isClosed: false };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    } else if (group !== undefined && (key === 'allow' || key === 'disallow')) {
      group.isClosed = true;
      if (value !== '') group.rules.push({ isAllowed: key === 'allow', path: value });
    } else if (group !== undefined && key === 'crawl-delay') {
      group.isClosed = true;
      group.delay = Math.max(group.delay, Number(value) || 0);
    }
  }
  return groups;
}

export function readRobots(text: string, agent: string): Robots {
  const groups = readGroups(text);
  const name = agent.toLowerCase();
  const own = groups.filter(({ agents }) =>
    agents.some((one) => one !== '' && one !== '*' && name.startsWith(one)),
  );
  const chosen = own.length > 0 ? own : groups.filter(({ agents }) => agents.includes('*'));
  return {
    rules: chosen.flatMap(({ rules }) => rules),
    delay: Math.max(0, ...chosen.map(({ delay }) => delay)),
  };
}

const describePath = (path: string): RegExp =>
  new RegExp(
    `^${path
      .replace(/[.+?^{}()|[\]\\]/gu, '\\$&')
      .replace(/\*+/gu, '.*')
      .replace(/\$(?!$)/gu, '\\$')}`,
    'u',
  );

export function isAllowed({ rules }: Robots, path: string): boolean {
  let best: Rule | null = null;
  for (const rule of rules) {
    if (!describePath(rule.path).test(path)) continue;
    const isLonger = best === null || rule.path.length > best.path.length;
    if (isLonger || (rule.path.length === best?.path.length && rule.isAllowed)) best = rule;
  }
  return best?.isAllowed ?? true;
}
