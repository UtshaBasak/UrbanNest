import { createContext, use, useCallback, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '../api/client';
import { getLanguage } from '../i18n';

const AuthContext = createContext(null);
const KEY = ['account'];

// Answers with null for a visitor
const fetchAccount = async () => (await http.get('/auth/session')).user;

export const AuthProvider = ({ children }) => {
  const client = useQueryClient();
  const { data: user = null, isPending: loading } = useQuery({
    queryKey: KEY,
    queryFn: fetchAccount,
    staleTime: 5 * 60_000,
  });

  // Nothing loaded for one person may be shown to the next
  const switchTo = useCallback(
    (account) => {
      client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== KEY[0] });
      client.setQueryData(KEY, account);
    },
    [client]
  );

  // The server writes notices and emails in the language this person uses the site in
  const { id, language = 'en' } = user || {};
  useEffect(() => {
    if (id && language !== getLanguage()) {
      http.put('/auth/me', { language: getLanguage() }).catch(() => {});
    }
  }, [id, language]);

  const value = useMemo(
    () => ({
      user,
      loading,
      // Answers whether a code is needed first
      login: async (credentials) => {
        const { user: account, needsCode = false } = await http.post('/auth/login', credentials);
        if (!needsCode) switchTo(account);
        return needsCode;
      },
      loginWithCode: async (code) => switchTo((await http.post('/auth/login/code', { code })).user),
      register: async (details) => switchTo((await http.post('/auth/register', details)).user),
      joinWithGoogle: async (details) =>
        switchTo((await http.post('/auth/google/new', details)).user),
      logout: async () => {
        await http.post('/auth/logout');
        switchTo(null);
      },
      deleteAccount: async () => {
        await http.delete('/auth/me');
        switchTo(null);
      },
      saveProfile: async (changes) => {
        const { user: saved } = await http.put(`/users/${user.id}`, changes);
        client.setQueryData(KEY, { ...user, ...saved });
        await client.invalidateQueries({ queryKey: ['users'] });
      },
      // Settings that belong to the account itself, such as which emails to get
      saveSettings: async (changes) => {
        const { user: saved } = await http.put('/auth/me', changes);
        client.setQueryData(KEY, { ...user, ...saved });
      },
      resetPassword: async (details) =>
        switchTo((await http.post('/auth/reset-password', details)).user),
      confirmEmail: async (token) => {
        await http.post('/auth/confirm-email', { token });
        await client.invalidateQueries({ queryKey: KEY });
      },
      changePassword: async (passwords) => {
        await http.put('/auth/password', passwords);
        client.setQueryData(KEY, { ...user, passwordSet: true });
      },
    }),
    [user, loading, client, switchTo]
  );
  return <AuthContext value={value}>{children}</AuthContext>;
};

// eslint-disable-next-line react-refresh/only-export-components -- the hook belongs with its provider
export const useAuth = () => use(AuthContext);
