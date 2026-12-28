import { screen, within } from '@testing-library/react';
import type { userEvent } from '@testing-library/user-event';

type User = ReturnType<typeof userEvent.setup>;

export const settingsButton = () => screen.getByRole('button', { name: 'Settings' });

export const settingsPanel = () => screen.queryByRole('region', { name: 'Settings' });

export async function openSettings(user: User): Promise<void> {
  if (!settingsPanel()) await user.click(settingsButton());
}

export const periodButton = (name: string) =>
  within(screen.getByRole('group', { name: 'Period' })).getByRole<HTMLButtonElement>('button', { name });

export const applyButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Apply' });

export const dateInput = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
