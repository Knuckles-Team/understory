import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  clearTokens,
  exchangeCode,
  getFreshAccessToken,
  loadTokens,
  onAuthLost,
  type StoredTokens,
} from './tokens';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthValue {
  status: AuthStatus;
  tokens: StoredTokens | null;
  email: string | null;
  displayName: string | null;
  signIn: (code: string, verifier: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshIdentity: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [tokens, setTokens] = useState<StoredTokens | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const stored = await loadTokens();
      if (!alive) return;
      if (!stored) {
        setStatus('signedOut');
        return;
      }
      setTokens(stored);
      try {
        await getFreshAccessToken();
      } catch {
        // Transient refresh failure: keep the session; calls surface errors.
      }
      if (!alive) return;
      const fresh = await loadTokens();
      if (!alive) return;
      setTokens(fresh);
      setStatus(fresh ? 'signedIn' : 'signedOut');
    })();
    const off = onAuthLost(() => {
      if (!alive) return;
      setTokens(null);
      setStatus('signedOut');
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      tokens,
      email:
        (typeof tokens?.claims?.email === 'string' ? tokens.claims.email : null) ??
        (typeof tokens?.claims?.preferred_username === 'string'
          ? tokens.claims.preferred_username
          : null),
      displayName: typeof tokens?.claims?.name === 'string' ? tokens.claims.name : null,
      signIn: async (code: string, verifier: string) => {
        const next = await exchangeCode(code, verifier);
        setTokens(next);
        setStatus('signedIn');
      },
      signOut: async () => {
        await clearTokens();
        setTokens(null);
        setStatus('signedOut');
      },
      refreshIdentity: async () => {
        await getFreshAccessToken(true).catch(() => null);
        const fresh = await loadTokens();
        setTokens(fresh);
        setStatus(fresh ? 'signedIn' : 'signedOut');
      },
    }),
    [status, tokens],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
