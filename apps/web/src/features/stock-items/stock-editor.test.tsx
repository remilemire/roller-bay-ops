import { expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ids, stock } from '../../../tests/fixtures';
import { StockEditor } from './stock-editor';

vi.mock('@/features/auth/auth-boundary', async () => {
  const { defaultMeasurementUnits } = await import('@roller-bay/shared/users');
  return {
    useCurrentUser: () => ({
      id: 'user-1',
      measurementUnits: defaultMeasurementUnits,
    }),
  };
});
vi.mock('@/components/ui/lookup', () => ({
  Lookup: ({
    label,
    error,
    onChange,
  }: {
    label: string;
    error?: string;
    onChange: (id: string) => void;
  }) => (
    <div>
      <button
        type="button"
        onClick={() =>
          onChange(label === 'Location' ? ids.location : ids.color)
        }
      >
        {label}
      </button>
      {error && <small>{`${label}: ${error}`}</small>}
    </div>
  ),
}));

it('shows rejected values beside their fields and clears one once it is edited', async () => {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StockEditor close={vi.fn()} />
    </QueryClientProvider>,
  );
  const kind = screen.getByLabelText('Stock type');
  expect(kind).toHaveDisplayValue('Used roll');
  await user.selectOptions(kind, 'new');
  const width = screen.getByLabelText('Width (in)');
  await user.type(width, '0');
  await user.type(screen.getByLabelText('Initial length (yd)'), '30');
  await user.click(screen.getByRole('button', { name: 'Save stock item' }));
  expect(await screen.findByText('Location: Required.')).toBeInTheDocument();
  expect(width).toBeInvalid();
  expect(width).toHaveAccessibleDescription('Must be greater than 0.');
  const notice = screen.getByRole('alert');
  expect(notice).toHaveTextContent('Some fields are missing or invalid.');
  expect(notice).not.toHaveTextContent(/width|location/i);
  await user.type(width, '54');
  expect(width).not.toBeInvalid();
});

it('allows a blank initial length only when a used roll has both measurements', async () => {
  const user = userEvent.setup();
  const close = vi.fn();
  const send = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(Response.json(stock));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StockEditor close={close} />
    </QueryClientProvider>,
  );
  const kind = screen.getByLabelText('Stock type');
  const length = screen.getByLabelText('Initial length (yd)');
  expect(length).toBeRequired();
  await user.selectOptions(kind, 'used');
  const depth = screen.getByLabelText('Radial depth (mm)');
  const tube = screen.getByLabelText('Tube outer diameter (mm)');
  await user.type(depth, '10');
  expect(length).toBeRequired();
  await user.type(tube, '50');
  expect(length).not.toBeRequired();
  await user.clear(depth);
  expect(length).toBeRequired();
  await user.type(depth, '10');
  await user.selectOptions(kind, 'remnant');
  expect(length).toBeRequired();
  await user.selectOptions(kind, 'used');
  await user.click(screen.getByRole('button', { name: 'Fabric color' }));
  await user.click(screen.getByRole('button', { name: 'Location' }));
  await user.type(screen.getByLabelText('Width (in)'), '54');
  await user.click(screen.getByRole('button', { name: 'Save stock item' }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  const body = JSON.parse(String(send.mock.calls[0]?.[1]?.body));
  expect(body).toMatchObject({
    isUsed: true,
    radialDepthMm: 10,
    tubeOuterDiameterMm: 50,
  });
  expect(body).not.toHaveProperty('initialLengthMm');
});
