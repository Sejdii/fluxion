import { screen } from '@testing-library/react';

export const metricRow = (name: string) => screen.getByRole('option', { name: new RegExp(`^${name}`) });

export const selectedRow = () => screen.getByRole('option', { selected: true });

export const headingText = () => screen.getByRole('heading', { level: 1 }).textContent;
