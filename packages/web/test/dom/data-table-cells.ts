import { screen, within } from '@testing-library/react';

export function lastRowCells(): (string | null)[] {
  const row = within(screen.getByRole('table')).getAllByRole('row').at(-1)!;
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
}
