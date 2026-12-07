"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getToken, setToken, User } from "@/lib/api";

type Ctx = { user: User | null; loading: boolean; signIn: (id: string, pw: string) => Promise<void>; signOut: () => void };
const AuthCtx = createContext<Ctx>({ user: null, loading: true, signIn: async () => {}, signOut: () => {} });
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const signOut = useCallback(() => { setToken(null); setUser(null); }, []);

  useEffect(() => {
    if (!getToken()) { setLoading(false); return; }
    api.me().then(setUser).catch(() => setToken(null)).finally(() => setLoading(false));
  }, []);
  useEffect(() => { window.addEventListener("sentinel-logout", signOut); return () => window.removeEventListener("sentinel-logout", signOut); }, [signOut]);

  const signIn = async (id: string, pw: string) => { const r = await api.login(id, pw); setToken(r.token); setUser(r.user); };
  return <AuthCtx.Provider value={{ user, loading, signIn, signOut }}>{children}</AuthCtx.Provider>;
}
