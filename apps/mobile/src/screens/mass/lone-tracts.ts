/**
 * Traits que la base donne sans le graduel qui les précède. Ailleurs, une section `[Tractus]` contient les
 * deux. Le moteur suit Divinum Officium et ne recompose rien : la page dit seulement ce qui manque.
 * `test-content/screens/mass/lone-tracts.test.ts` contrôle cette liste.
 */
import type { MassPart } from '@vigilia/liturgy-engine';

/** S. Jean Chrysostome et S. Jean Bosco, quand ils tombent après la Septuagésime. */
export const LONE_TRACT_FILES: readonly string[] = ['Sancti/01-27', 'Sancti/01-31'];

/** Vrai si cette partie montre un trait sans son graduel. */
export const lacksGradual = ({ key, blocks }: Pick<MassPart, 'key' | 'blocks'>): boolean =>
  key === 'gradual' &&
  blocks
    .flatMap(({ items }) => items)
    .some(
      (item) =>
        item.kind === 'text' &&
        item.sources.some(
          ({ domain, file, section }) =>
            domain === 'missa' && section === 'Tractus' && LONE_TRACT_FILES.includes(file),
        ),
    );
