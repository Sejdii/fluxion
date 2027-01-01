import type { WorkSchedule } from '@fluxion/insight';
import { fireEvent, screen, within } from '@testing-library/react';
import type { userEvent } from '@testing-library/user-event';
import type { DashboardSource } from '#src/dashboard-state.ts';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { openSettings, settingsPanel } from '#test/dom/settings-panel.ts';
import { byGroup } from '#test/fake-source.ts';

export const scheduleDialog = () => screen.queryByRole('dialog', { name: 'Work schedule' });

export async function editWorkSchedule(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await openSettings(user);
  await user.click(within(settingsPanel()!).getByRole('button', { name: 'Edit work schedule' }));
}

export const weekdays: WorkSchedule = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
};
export const HOLIDAY = '2026-03-09';

export async function mounted(stored?: WorkSchedule, places: Partial<DashboardSource> = {}) {
  if (stored) localStorage.setItem('fluxion.workSchedule', JSON.stringify(stored));
  return mountApp({
    dashboard: {
      holidayCountries: async () => [{ code: 'DE', name: 'Germany' }],
      holidayRegions: async () => [{ code: 'DE-BY', name: 'Bayern' }],
      ...places,
      result: byGroup({
        pr: async ({ workSchedule }) =>
          aDashboard({
            metrics: [aDashboardMetric()],
            ...(workSchedule && workSchedule !== 'off' ? { workSchedule } : {}),
          }),
      }),
    },
  });
}

export async function editing(stored: WorkSchedule | undefined = weekdays, places: Partial<DashboardSource> = {}) {
  const user = await mounted(stored, places);
  await editWorkSchedule(user);
  return user;
}

export const dialog = () => within(scheduleDialog()!);
export const button = (name: string) => dialog().getByRole<HTMLButtonElement>('button', { name });
export const input = (label: string) => dialog().getByLabelText<HTMLInputElement>(label);
export const useSchedule = () => dialog().getByRole<HTMLInputElement>('checkbox', { name: 'Use a work schedule' });
export const setTime = (label: string, value: string) => fireEvent.change(input(label), { target: { value } });
export const dayBar = (day: string) => dialog().getByRole('group', { name: day });
export const countedHours = (day: string) => dayBar(day).querySelector('.week-hours')!.textContent;
export const shaded = (day: string) =>
  [...dayBar(day).querySelectorAll<HTMLElement>('.week-counted')].map((each) => each.style.cssText);
export const facts = () => dialog().getByRole('region', { name: 'What this changes' }).textContent;
export const topBar = () => screen.getByRole('banner').textContent;
