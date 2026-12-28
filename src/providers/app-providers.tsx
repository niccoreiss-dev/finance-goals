"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { ToastProvider } from "@/components/ui/toast";
import type { SessionUser } from "@/lib/auth";

type Theme = "dark" | "light";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme precisa estar dentro de AppProviders");
  return context;
}

type SessionContextValue = {
  user: SessionUser;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSessionUser(): SessionUser {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSessionUser precisa estar dentro de AppProviders");
  return context.user;
}

export function AppProviders({
  children,
  user,
}: {
  children: React.ReactNode;
  user: SessionUser;
}) {
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    const stored = window.localStorage.getItem("fg-theme") as Theme | null;
    const initial = stored ?? (user.theme === "light" ? "light" : "dark");
    setThemeState(initial);
    document.documentElement.dataset.theme = initial;
  }, [user.theme]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem("fg-theme", next);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark") }),
    [theme, setTheme],
  );

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeContext.Provider value={value}>
        <SessionContext.Provider value={{ user }}>
          <ToastProvider>{children}</ToastProvider>
        </SessionContext.Provider>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}
