import { QueryClient } from '@tanstack/react-query';

// Asking again does not help when the answer is "not allowed" or "not found"
const isWorthRetrying = (failures, error) =>
  failures < 2 && !(error.status >= 400 && error.status < 500);

export const createQueryClient = (defaults = {}) =>
  new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: isWorthRetrying, ...defaults } },
  });
