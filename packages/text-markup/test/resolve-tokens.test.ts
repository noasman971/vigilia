import { describe, expect, test } from 'vitest';
import { MAX_TOKEN_DEPTH, resolveTokens, textOf, type TokenResolver } from '../src/index.ts';
import { describeShown, ORDO, parse, PROPER } from './support.ts';

const TEXTS: Readonly<Record<string, string>> = {
  Oremus: 'v. Orémus.\n',
  'Dominus vobiscum': 'V. Dóminus vobíscum.\nR. Et cum spíritu tuo.\n',
  Salutatio: '$Dominus vobiscum\n$Oremus',
  Manus: 'v. Per eúndem (Jungit manus.) Christum',
  Boucle: '$Boucle',
};
const resolve: TokenResolver = ({ name }) => TEXTS[name] ?? null;

const develop = (source: string, resolver: TokenResolver = resolve) =>
  resolveTokens(parse(source), resolver, PROPER).filter((block) => block.kind !== 'none');

describe('resolveTokens', () => {
  test('le texte prend la place du jeton, et sa ligne', () => {
    const blocks = develop('!Rubrica\n$Oremus\nDeus, qui');
    expect(blocks.map((block) => [block.kind, block.line, textOf(block)])).toEqual([
      ['rubric', 1, 'Rubrica'],
      ['text', 2, 'Orémus.'],
      ['text', 3, 'Deus, qui'],
    ]);
  });

  test('un texte développé peut contenir des jetons', () => {
    expect(develop('$Salutatio').map((block) => block.kind)).toEqual(['versicle', 'response', 'text']);
  });

  test('une chaîne se lit comme l’Ordo : parenthèses en rubrique, même dans un propre', () => {
    expect(describeShown(develop('$Manus')[0]!)).toContain('rubric:Jungit manus.');
  });

  test('un propre rend son contexte : la parenthèse de l’Évangile reste dite', () => {
    const source = 'Síloë (quod interpretátur Missus)';
    const blocks = resolveTokens(parse('&evangelium', ORDO), () => ({ source, context: PROPER }), ORDO);
    expect(blocks.map((block) => textOf(block))).toEqual([source]);
    expect(describeShown(blocks[0]!)).toEqual([`text:${source}`]);
  });

  test('chaîne vide : rien à dire ; `null` : texte absent, avec le nom du jeton', () => {
    expect(resolveTokens(parse('&Gloria'), () => '', PROPER)).toEqual([]);
    expect(develop('&Inconnu')).toMatchObject([
      { kind: 'missing', token: { sigil: '&', name: 'Inconnu', args: null } },
    ]);
  });

  test('une boucle s’arrête, et se voit', () => {
    let calls = 0;
    const blocks = develop('$Boucle', (token) => {
      calls++;
      return resolve(token);
    });
    expect(calls).toBe(MAX_TOKEN_DEPTH);
    expect(blocks.map((block) => block.kind)).toEqual(['missing']);
  });
});
