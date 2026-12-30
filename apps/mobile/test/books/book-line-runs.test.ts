import { describe, expect, it } from 'vitest';
import { describeLine } from '../../src/books/book-line-runs.ts';
import { RUN_STYLES } from '../../src/prayer-text/runs.ts';

const text = (line: Parameters<typeof describeLine>[0]) =>
  describeLine(line).runs.map(
    (run) => `${run.tone === 'rubric' ? 'R' : ''}${run.face === 'italic' ? 'i' : ''}:${run.text}`,
  );

describe('ligne d’un livre', () => {
  it('le numéro de l’alinéa est rouge, comme ceux des versets ; l’italique est celle du livre', () => {
    expect(text('2. Il est ⟦grand⟧, dit-il.')).toEqual(['R:2. ', ':Il est ', 'i:grand', ':, dit-il.']);
    expect(text('⟦Venez⟧ à moi.')).toEqual(['i:Venez', ':: à moi.'.slice(1)]);
  });

  it('les numéros que le livre imprime autrement restent comme il les imprime', () => {
    expect(text('4 ⟦Mettez⟧')).toEqual(['R:4 ', 'i:Mettez']);
    expect(text('2, Votre')).toEqual(['R:2, ', ':Votre']);
    expect(text('I. Il faut')).toEqual(['R:I. ', ':Il faut']);
    expect(text('⟦5. Tout⟧')).toEqual(['i:5. Tout']);
  });

  it('une date ou un mot au début n’est pas un numéro', () => {
    expect(text('Il y a 3 jours.')).toEqual([':Il y a 3 jours.']);
    expect(text('Ici.')).toEqual([':Ici.']);
  });

  it('un passage que l’édition n’a pas se dit en rouge : ces mots ne sont pas du livre', () => {
    expect(describeLine({ missing: 'Il manque une page.' })).toEqual({
      isCentered: true,
      runs: [{ text: 'Il manque une page.', face: RUN_STYLES.caption.face, tone: 'rubric' }],
    });
  });

  it('une ligne du milieu le reste', () => {
    expect(describeLine({ centered: '⟦Voix⟧' }).isCentered).toBe(true);
    expect(describeLine('Un alinéa.').isCentered).toBe(false);
    expect(describeLine({ centered: 'PRIÈRE' }).runs.map((run) => run.text)).toEqual(['PRIÈRE']);
  });
});
