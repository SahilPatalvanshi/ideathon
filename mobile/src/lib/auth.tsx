import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import { clearToken, post, refreshSession, setSessionLostHandler } from "./api";
import type { User } from "./types";

interface AuthValue {
  /** undefined while the saved session is being checked. */
  user: User | null | undefined;
  setUser: (user: User) => void;
  login: (email: string, password: string) => Promise<User>;
  register: (body: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
  /** Shown on the login screen after a logout or an expired session. */
  notice: string | null;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Where each role starts: customers on "/", shopkeepers (merchants) and admins on their own tabs. */
export function homeFor(role: User["role"] | undefined): "/" | "/shopkeeper" | "/admin" {
  return role === "shopkeeper" ? "/shopkeeper" : role === "admin" ? "/admin" : "/";
}

/** Check the saved session once per app start (also under React's double effects in dev). */
let boot: Promise<User | null> | null = null;
function restoreSession(): Promise<User | null> {
  boot ??= (async () => {
    // A refresh also hands a phone the access token it needs for videos and photos.
    const res = await refreshSession();
    if (!res?.ok) return null;
    return (await res.json()) as User;
  })().catch(() => null);
  return boot;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);

  const signOutLocally = useCallback((message: string | null) => {
    clearToken();
    boot = null;
    setNotice(message);
    setUserState(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    restoreSession().then(async (u) => {
      if (cancelled) return;
      setUserState(u);
    });
    return () => {
      cancelled = true;
    };
  }, [signOutLocally]);

  // Session gone in the middle of using the app: back to login.
  useEffect(() => {
    setSessionLostHandler(() => signOutLocally("Your session has expired. Please log in again."));
    return () => setSessionLostHandler(null);
  }, [signOutLocally]);

  // On a phone, keep the media token fresh (access tokens last 15 minutes).
  const loggedIn = Boolean(user);
  useEffect(() => {
    if (!loggedIn || Platform.OS === "web") return;
    const timer = setInterval(() => void refreshSession(), 12 * 60 * 1000);
    return () => clearInterval(timer);
  }, [loggedIn]);

  const acceptUser = useCallback(
    async (u: User): Promise<User> => {
      setNotice(null);
      setUserState(u);
      return u;
    },
    [],
  );

  const login = useCallback(
    async (email: string, password: string) => acceptUser(await post<User>("/auth/login", { email, password })),
    [acceptUser],
  );

  const register = useCallback(
    async (body: Record<string, unknown>) => acceptUser(await post<User>("/auth/register", body)),
    [acceptUser],
  );

  const logout = useCallback(async () => {
    try {
      await post("/auth/logout");
    } catch {
      // Cookies are httpOnly, so only the server can clear them; try again next time.
    }
    signOutLocally("You've been logged out.");
  }, [signOutLocally]);

  const setUser = useCallback((u: User) => setUserState(u), []);

  return (
    <AuthContext.Provider value={{ user, setUser, login, register, logout, notice }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** The signed-in customer, inside the customer screens (which only render with a user). */
export function useUser(): User & { setUser: (u: User) => void } {
  const { user, setUser } = useAuth();
  if (!user) throw new Error("useUser needs a signed-in user");
  return { ...user, setUser };
}
