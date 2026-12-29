import { useState } from 'react';
import type { Camera, MapCover, MapSize } from '../../churches/map-camera';
import {
  arriveBoard,
  followBoard,
  openBoard,
  readAim,
  sendBoard,
  turnBoard,
  type Board,
  type Motion,
} from '../../churches/map-motion';
import { useAppTheme } from '../../theme/app-theme';

export type MapBoard = {
  readonly board: Board;
  readonly goTo: (camera: Camera) => void;
  /** Change la vue où elle va : des appuis rapprochés s'ajoutent, même si l'écran n'a pas encore suivi. */
  readonly adjust: (change: (aim: Camera) => Camera) => void;
  /** Suit les doigts. `epoch` : la carte d'où vient ce mouvement ; une carte quittée ne compte plus. */
  readonly follow: (epoch: number, motion: Motion, isDone: boolean) => void;
  /** Au bout d'un glissé demandé par `goTo`. */
  readonly arrive: (epoch: number, motion: Motion) => void;
};

/**
 * La carte, et où elle en est de sa promenade.
 * @param cover Ce que couvrent les filtres et le panneau.
 */
export function useMapBoard(start: () => Camera, size: MapSize, cover: MapCover): MapBoard {
  const { duration } = useAppTheme();
  const [board, setBoard] = useState(() => openBoard(start(), size));
  const [lastCover, setLastCover] = useState(cover);
  if (board.size.width !== size.width || board.size.height !== size.height) {
    setBoard(turnBoard(board, lastCover, size, cover));
  }
  if (lastCover !== cover) setLastCover(cover);
  const adjust = (aimFrom: (aim: Camera) => Camera) =>
    setBoard((current) => sendBoard(current, aimFrom(readAim(current)), duration.page > 0));
  const goTo = (camera: Camera) => adjust(() => camera);
  const change = (epoch: number, next: (current: Board) => Board) =>
    setBoard((current) => (current.epoch === epoch ? next(current) : current));
  const follow = (epoch: number, motion: Motion, isDone: boolean) =>
    change(epoch, (current) => followBoard(current, motion, isDone));
  const arrive = (epoch: number, motion: Motion) => change(epoch, (current) => arriveBoard(current, motion));
  return { board, goTo, adjust, follow, arrive };
}
