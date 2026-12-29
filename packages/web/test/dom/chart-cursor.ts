import { act, screen } from '@testing-library/react';

export const chartCursor = () => screen.getByRole('application', { name: /choose periods$/ });

export const focusTheChart = () => act(() => chartCursor().focus());

export const announced = () =>
  [...document.querySelectorAll('[aria-live="polite"]')].map((region) => region.textContent).join(' | ');
