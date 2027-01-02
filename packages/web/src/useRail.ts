import { useRef, useState } from 'react';
import { browserStorage } from '#src/browser-storage.ts';
import type { Landing } from '#src/landing.ts';
import { isRailHidden, rememberRail } from '#src/rail-setting.ts';
import { useNarrowScreen } from '#src/useNarrowScreen.ts';

export function useRail(landing: Landing) {
  const narrow = useNarrowScreen();
  const [chosenHidden, setChosenHidden] = useState(() => isRailHidden(browserStorage()));
  const railElement = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const hidden = chosenHidden && !narrow;
  const toggle = (): void => {
    if (railElement.current?.contains(document.activeElement)) button.current?.focus();
    setChosenHidden(!hidden);
    rememberRail(browserStorage(), !hidden);
  };
  const buttonRef = (shown: HTMLButtonElement | null): void => {
    button.current = shown;
    if (hidden) landing.current = shown;
  };
  return { hidden, narrow, toggle, railElement, buttonRef };
}
