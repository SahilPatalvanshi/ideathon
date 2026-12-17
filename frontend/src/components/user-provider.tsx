"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { post } from "@/lib/api";
import type { User } from "@/lib/types";

interface UserContextValue {
  user: User | null;
  loading: boolean;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
  loggingOut: boolean;
}

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
  const { data, setData, loading } = useApi<User>("/auth/me");
  const [loggingOut, setLoggingOut] = useState(false);

  const logout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await post("/auth/logout");
    } catch {
      // The session cookies are httpOnly, so only the server can clear them.
      toast.error("Couldn't log out. Check your connection and try again.");
      setLoggingOut(false);
      return;
    }
    // A full load (not router.push) drops the previous user's pages that Next keeps mounted.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login?loggedOut=1");
  }, []);

  return (
    <UserContext.Provider value={{ user: data, loading, setUser: setData, logout, loggingOut }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be used inside <UserProvider>");
  return ctx;
}
