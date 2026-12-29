import type { AgentEntry } from '@fluxion/people';
import { screen, within } from '@testing-library/react';
import type { userEvent } from '@testing-library/user-event';
import { openSettings, settingsPanel } from '#test/dom/settings-panel.ts';

export const claude: AgentEntry = { entry: 'claude', builtIn: true, disabled: false };

export const drawer = () => screen.getByRole('dialog', { name: 'Agent list' });

export async function manageAgentsFromSettings(user: ReturnType<typeof userEvent.setup>) {
  await openSettings(user);
  await user.click(within(settingsPanel()!).getByRole('button', { name: 'Manage agents' }));
}
