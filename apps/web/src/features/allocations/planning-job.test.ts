import { expect, it, vi } from 'vitest';
import { requirementInput } from '@roller-bay/shared/allocations';
import { allocation } from '../../../tests/fixtures';
import { api } from '@/lib/api';
import { generatePlan } from './planning-job';

vi.mock('@/lib/api', async (original) => ({
  ...(await original<typeof import('@/lib/api')>()),
  api: vi.fn(),
}));

it('stops polling an unresponsive worker and reattaches to the same job on resume', async () => {
  const call = vi.mocked(api);
  call.mockResolvedValue({ status: 'searching' });
  const run = () =>
    generatePlan(
      'stalled-search',
      { requirements: allocation.requirements.map(requirementInput) },
      new AbortController().signal,
      vi.fn(),
    );
  vi.useFakeTimers();
  try {
    const waiting = expect(run()).rejects.toMatchObject({ status: 408 });
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    await waiting;
    const attempts = call.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(call).toHaveBeenCalledTimes(attempts);
    call.mockResolvedValue({ status: 'cancelled' });
    await expect(run()).resolves.toBeNull();
    expect(call.mock.calls.at(-1)).toEqual(call.mock.calls[0]);
  } finally {
    vi.useRealTimers();
  }
});
