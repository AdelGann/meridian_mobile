import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  devLogin as apiDevLogin,
  getMe,
  loadApiOverride,
  loginUser,
  registerUser,
  type AuthUser,
} from "@/api";

type AuthState = {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginDev: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

const TOKEN_KEY = "meridian:token";
const USER_KEY = "meridian:user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        await loadApiOverride();
        const [storedToken, storedUser] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (storedToken) {
          try {
            const me = await getMe(storedToken);
            setToken(storedToken);
            setUser(me);
          } catch {
            await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
          }
        } else if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persist = useCallback(async (newToken: string, newUser: AuthUser) => {
    setToken(newToken);
    setUser(newUser);
    try {
      await AsyncStorage.multiSet([
        [TOKEN_KEY, newToken],
        [USER_KEY, JSON.stringify(newUser)],
      ]);
    } catch {}
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginUser({ email, password });
      await persist(res.access_token, res.user);
    },
    [persist],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await registerUser({ name, email, password });
      await persist(res.access_token, res.user);
    },
    [persist],
  );

  const loginDev = useCallback(async () => {
    const res = await apiDevLogin();
    await persist(res.access_token, res.user);
  }, [persist]);

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    try {
      await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    } catch {}
  }, []);

  const value = useMemo(
    () => ({ token, user, loading, login, register, loginDev, logout }),
    [token, user, loading, login, register, loginDev, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
