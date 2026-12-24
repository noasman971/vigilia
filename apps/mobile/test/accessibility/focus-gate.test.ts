import { describe, expect, test } from 'vitest';
import { createFocusGate } from '../../src/accessibility/focus-gate.ts';

type Block = { readonly id: string };

function openGate() {
  const sent: string[] = [];
  return { sent, gate: createFocusGate<Block>(({ id }) => sent.push(id)) };
}

describe('lecteur d’écran et feuille ouverte', () => {
  test('sans feuille, une flèche l’envoie tout de suite', () => {
    const { gate, sent } = openGate();
    gate.moveTo({ id: 'canon' });
    expect(sent).toEqual(['canon']);
  });

  test('un saut choisi dans une feuille attend qu’elle soit partie', () => {
    const { gate, sent } = openGate();
    gate.hold();
    gate.moveTo({ id: 'canon' });
    expect(sent).toEqual([]);
    gate.release();
    expect(sent).toEqual(['canon']);
  });

  test('retenu deux fois, seul le dernier lieu compte, une seule fois', () => {
    const { gate, sent } = openGate();
    gate.hold();
    gate.moveTo({ id: 'introit' });
    gate.moveTo({ id: 'canon' });
    gate.release();
    gate.release();
    expect(sent).toEqual(['canon']);
  });

  test('page montée après la fermeture : le saut arrivé plus tard part aussitôt', () => {
    const { gate, sent } = openGate();
    gate.hold();
    gate.release();
    expect(sent).toEqual([]);
    gate.moveTo({ id: 'canon' });
    expect(sent).toEqual(['canon']);
  });
});
