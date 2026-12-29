import { fireEvent, screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

const bandAt = (index: number) => document.querySelectorAll('.chart .hover')[index] as Element;

function centreOf(band: Element): number {
  return Number(band.getAttribute('x')) + Number(band.getAttribute('width')) / 2;
}

function pointerAt(index: number, keys?: string) {
  const target = bandAt(index);
  return { ...(keys ? { keys } : {}), target, coords: { clientX: centreOf(target) } };
}

export const pressOn = (user: UserEvent, index: number) => user.pointer(pointerAt(index, '[MouseLeft>]'));

export const moveTo = (user: UserEvent, index: number) => user.pointer(pointerAt(index));

export const release = (user: UserEvent) => user.pointer('[/MouseLeft]');

export const moveFarRightOfThePlot = (user: UserEvent) =>
  user.pointer({ target: document.body, coords: { clientX: 10_000 } });

export const leaveTheWindow = () => fireEvent.blur(window);

export async function drag(user: UserEvent, from: number, to: number): Promise<void> {
  await pressOn(user, from);
  await moveTo(user, to);
  await release(user);
}

export const dragAcrossTheChart = (user: UserEvent) => drag(user, 0, 1);

export const zoomOutButton = () => screen.queryByRole<HTMLButtonElement>('button', { name: 'Zoom out' });

export const dragHighlight = () => document.querySelector('.chart .selection-label');
