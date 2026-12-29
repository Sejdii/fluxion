import type { UserEvent } from '@testing-library/user-event';

function pointerAt(keys: string | undefined, clientX: number) {
  const target = document.querySelector('.chart .hover') as Element;
  return { ...(keys ? { keys } : {}), target, coords: { clientX } };
}

export async function dragAcrossTheChart(user: UserEvent): Promise<void> {
  await user.pointer([pointerAt('[MouseLeft>]', 100), pointerAt(undefined, 600), { keys: '[/MouseLeft]' }]);
}
