import { useEffect, useState } from 'react';

const TICK = 500;

/** Compte à rebours du silence. L'heure de fin fait foi : une app mise en veille reprend au bon compte. */
export function useSilence(minutes: number) {
  const [end, setEnd] = useState<number | null>(null);
  const [left, setLeft] = useState(minutes * 60);
  const [isOver, setOver] = useState(false);
  useEffect(() => {
    if (end === null) return undefined;
    const timer = setInterval(() => {
      const next = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(next);
      if (next > 0) return;
      setEnd(null);
      setOver(true);
    }, TICK);
    return () => clearInterval(timer);
  }, [end]);
  return {
    seconds: end === null && !isOver ? minutes * 60 : left,
    isRunning: end !== null,
    isOver,
    start: () => {
      setOver(false);
      setLeft(minutes * 60);
      setEnd(Date.now() + minutes * 60_000);
    },
    stop: () => {
      setOver(false);
      setEnd(null);
    },
  };
}
