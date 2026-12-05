import { useCallback, useState } from 'react';

export interface Size {
  width: number;
  height: number;
}

const DEFAULT_SIZE: Size = { width: 720, height: 320 };
const MIN_WIDTH = 240;
const MIN_HEIGHT = 180;

export function useSize(): [(element: HTMLDivElement | null) => (() => void) | undefined, Size] {
  const [size, setSize] = useState(DEFAULT_SIZE);
  const ref = useCallback((element: HTMLDivElement | null) => {
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () =>
      setSize({
        width: Math.max(MIN_WIDTH, Math.round(element.clientWidth)),
        height: Math.max(MIN_HEIGHT, Math.round(element.clientHeight)),
      });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}
