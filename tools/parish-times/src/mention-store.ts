/** Garde ce qu'une page dit des confessions, et retire ce qu'elle ne dit plus. */
import { readNow, type Store } from './store.ts';
import type { Mention } from './types.ts';

export type JudgedMention = Mention & { readonly certaintyDoubts: readonly string[] };

/** Un texte qui n'est plus sur la page n'est plus un horaire : il sort de l'export aussitôt. */
export function dropMentions(store: Store, url: string, kept: readonly string[] = []): number {
  const gone = store
    .list<{ id: number; fingerprint: string }>(
      'SELECT id, fingerprint FROM mentions WHERE page = ? AND is_present',
      url,
    )
    .filter(({ fingerprint }) => !kept.includes(fingerprint));
  for (const { id } of gone) store.run('UPDATE mentions SET is_present = 0 WHERE id = ?', id);
  return gone.length;
}

/** `appeared_at` repart de zéro quand un texte revient, ou quand ses heures sont lues autrement. */
export function keepMentions(store: Store, url: string, mentions: readonly JudgedMention[]): void {
  const now = readNow();
  store.together(() => {
    for (const { fingerprint, heading, text, rules, certaintyDoubts } of mentions) {
      store.run(
        `INSERT INTO mentions (page, fingerprint, heading, text, rules, doubts, appeared_at, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (page, fingerprint) DO UPDATE SET
           appeared_at = CASE WHEN is_present AND rules = excluded.rules THEN appeared_at ELSE excluded.appeared_at END,
           heading = excluded.heading, rules = excluded.rules, doubts = excluded.doubts, is_present = 1, seen_at = excluded.seen_at`,
        ...[
          url,
          fingerprint,
          heading,
          text,
          JSON.stringify(rules),
          JSON.stringify(certaintyDoubts),
          now,
          now,
        ],
      );
    }
    dropMentions(
      store,
      url,
      mentions.map(({ fingerprint }) => fingerprint),
    );
  });
}

export const confirmMentions = (store: Store, url: string): number =>
  store.run('UPDATE mentions SET seen_at = ? WHERE page = ? AND is_present', readNow(), url);
