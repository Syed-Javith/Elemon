import { useEffect, useState } from 'react';

export function Typewriter({ text, id, speed = 22 }: { text: string; id: number | string; speed?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const k = Math.min(text.length, Math.floor((performance.now() - start) / speed) + 1);
      setN(k);
      if (k < text.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, id, speed]);
  return <span>{text.slice(0, n)}</span>;
}
