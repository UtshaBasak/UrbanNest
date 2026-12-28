import { useQuery } from '@tanstack/react-query';
import { http } from '../api/client';

/** What this site has set up: `google`, and the public key of the bot check as `turnstile`. */
export const useSignInOptions = () =>
  useQuery({
    queryKey: ['sign-in-options'],
    queryFn: () => http.get('/auth/options'),
    staleTime: Infinity,
  }).data || {};
