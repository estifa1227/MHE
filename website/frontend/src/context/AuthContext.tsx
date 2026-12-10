import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  authApi,
  setAccessToken,
  type AuthUserProfile,
} from '../lib/api';

interface AuthContextValue {
  user: AuthUserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<AuthUserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async (): Promise<AuthUserProfile | null> => {
    try {
      const me = await authApi.me();
      setUser(me.user);
      return me.user;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    authApi
      .refresh()
      .then(async (session) => {
        if (!active) return;
        setAccessToken(session.accessToken);
        const me = await authApi.me();
        if (active) setUser(me.user);
      })
      .catch(() => {
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (
    email: string,
    password: string,
  ): Promise<AuthUserProfile> => {
    const session = await authApi.login({ email, password });
    setAccessToken(session.accessToken);
    const me = await authApi.me();
    setUser(me.user);
    return me.user;
  };

  const logout = async (): Promise<void> => {
    try {
      await authApi.logout();
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext) ?? null;
}
