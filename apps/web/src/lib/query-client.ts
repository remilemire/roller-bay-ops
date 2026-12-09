import { onlineManager, QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Surface connection failures even when the browser already knows it is offline.
        networkMode: 'always',
        refetchOnReconnect: true,
        staleTime: 30_000,
        retry: (count, error) =>
          count < 2 &&
          onlineManager.isOnline() &&
          !(error instanceof ApiError && (error.retryAfterMs ?? 0) > 10_000) &&
          (!(error instanceof ApiError) ||
            error.status === 429 ||
            error.status >= 500),
        retryDelay: (attempt, error) =>
          error instanceof ApiError && error.retryAfterMs !== undefined
            ? error.retryAfterMs
            : Math.min(1000 * 2 ** attempt, 10000),
      },
      // Writes need explicit recovery using the same payload and concurrency tokens.
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}
