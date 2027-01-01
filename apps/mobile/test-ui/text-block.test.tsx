// Ce qu'un réglage redessine : les textes qu'il change, pas les autres. Dans l'app, le compilateur de React garde les mêmes
// fonctions d'un dessin à l'autre ; ici, le test les garde lui-même.
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { TextBlock } from '../src/reading/text-block';

type Block = { readonly id: string; readonly runs: readonly { readonly text: string }[] };

const press = {
  onStartShouldSetResponder: () => true,
  onResponderGrant: () => undefined,
  onResponderRelease: () => undefined,
};
const makeBlock = (text: string): Block => ({ id: 'introit-1', runs: [{ text }] });

describe('un bloc de la page', () => {
  const draw = jest.fn(({ runs }: Block) => <Text>{runs.map(({ text }) => text).join('')}</Text>);
  beforeEach(() => draw.mockClear());

  it('refait à l’identique, il ne se redessine pas', async () => {
    await render(<TextBlock block={makeBlock('Lorem ipsum.')} render={draw} press={press} />);
    await screen.rerender(<TextBlock block={makeBlock('Lorem ipsum.')} render={draw} press={press} />);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('un mot change : il se redessine', async () => {
    await render(<TextBlock block={makeBlock('Lorem ipsum.')} render={draw} press={press} />);
    await screen.rerender(<TextBlock block={makeBlock('Lorem dolor.')} render={draw} press={press} />);
    expect(screen.getByText('Lorem dolor.')).toBeOnTheScreen();
    expect(screen.queryByText('Lorem ipsum.')).toBeNull();
  });

  it('un autre dessin ou un autre geste : il se redessine aussi', async () => {
    const block = makeBlock('Lorem ipsum.');
    await render(<TextBlock block={block} render={draw} press={press} />);
    await screen.rerender(<TextBlock block={block} render={draw} press={{ ...press }} />);
    expect(draw).toHaveBeenCalledTimes(2);
    const other = jest.fn(() => <Text>Autrement</Text>);
    await screen.rerender(<TextBlock block={block} render={other} press={press} />);
    expect(screen.getByText('Autrement')).toBeOnTheScreen();
  });
});
