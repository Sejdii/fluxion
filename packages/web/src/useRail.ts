import { useRef, useState } from 'react';
import { browserStorage } from '#src/browser-storage.ts';
import type { Landing } from '#src/landing.ts';
import { isRailHidden, rememberRail } from '#src/rail-setting.ts';
import { useNarrowScreen } from '#src/useNarrowScreen.ts';

export function useRail(landing: Landing) {
  const narrow = useNarrowScreen();
  const [chosen, setChosen] = useState(() => isRailHidden(browserStorage()));
  const element = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const hidden = chosen && !narrow;
  const toggle = (): void => {
    if (element.current?.contains(document.activeElement)) button.current?.focus();
    setChosen(!hidden);
    rememberRail(browserStorage(), !hidden);
  };
  const buttonRef = (shown: HTMLButtonElement | null): void => {
    button.current = shown;
    if (hidden) landing.current = shown;
  };
  return { hidden, narrow, toggle, element, buttonRef };
}
