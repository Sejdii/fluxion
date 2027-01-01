import { screen, within } from '@testing-library/react';
import type { userEvent } from '@testing-library/user-event';
import { openSettings, settingsPanel } from '#test/dom/settings-panel.ts';

export const scheduleDialog = () => screen.queryByRole('dialog', { name: 'Work schedule' });

export async function editWorkSchedule(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await openSettings(user);
  await user.click(within(settingsPanel()!).getByRole('button', { name: 'Edit work schedule' }));
}
