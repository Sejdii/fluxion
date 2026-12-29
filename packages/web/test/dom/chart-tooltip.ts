import { screen } from '@testing-library/react';
import type { userEvent } from '@testing-library/user-event';

export async function tooltipOfTheLastPeriod(user: ReturnType<typeof userEvent.setup>) {
  await user.hover([...document.querySelectorAll('.chart svg rect[fill="transparent"]')].at(-1)!);
  return screen.getByRole('tooltip').textContent;
}
