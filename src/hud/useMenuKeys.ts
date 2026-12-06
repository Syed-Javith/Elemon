import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/soundEngine';

/**
 * Keyboard navigation for a grid menu: arrows move, Z/Enter/Space select, X/Esc/Backspace go back.
 */
export function useMenuKeys(opts: {
  count: number;
  cols?: number;
  enabled?: boolean;
  onSelect: (i: number) => void;
  onBack?: () => void;
  initial?: number;
}) {
  const { count, cols = 1, enabled = true } = opts;
  const [focus, setFocus] = useState(opts.initial ?? 0);
  const ref = useRef(opts);
  ref.current = opts;
  useEffect(() => {
    if (focus >= count) setFocus(Math.max(0, count - 1));
  }, [count, focus]);
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat && (e.key === 'Enter' || e.key === 'z')) return;
      const { onSelect, onBack } = ref.current;
      let next = focus;
      switch (e.key) {
        case 'ArrowRight':
          next = Math.min(count - 1, focus + 1);
          break;
        case 'ArrowLeft':
          next = Math.max(0, focus - 1);
          break;
        case 'ArrowDown':
          next = Math.min(count - 1, focus + cols);
          break;
        case 'ArrowUp':
          next = Math.max(0, focus - cols);
          break;
        case 'Enter':
        case 'z':
        case 'Z':
        case ' ':
          e.preventDefault();
          onSelect(focus);
          return;
        case 'Escape':
        case 'x':
        case 'X':
        case 'Backspace':
          if (onBack) {
            e.preventDefault();
            onBack();
          }
          return;
        default:
          return;
      }
      e.preventDefault();
      if (next !== focus) {
        sfx.blip();
        setFocus(next);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, focus, count, cols]);
  return [focus, setFocus] as const;
}
