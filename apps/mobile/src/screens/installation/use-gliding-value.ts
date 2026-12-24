import { useEffect, useRef, useState } from 'react';
import { glide } from './glide';

/**
 * Suit une valeur qui avance par à-coups, sans saut visible. Pour un écran court et léger : chaque image
 * est un rendu.
 * @param duration Temps pour la rejoindre, en ms ; 0 (mouvement réduit) : tout de suite.
 */
export function useGlidingValue(target: number, duration: number): number {
  const [shown, setShown] = useState(target);
  const reached = useRef(target);
  useEffect(() => {
    if (duration === 0) return undefined;
    const from = reached.current;
    let startedAt: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      startedAt ??= now;
      const value = glide(from, target, (now - startedAt) / duration);
      reached.current = value;
      setShown(value);
      if (value !== target) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return duration === 0 ? target : shown;
}
