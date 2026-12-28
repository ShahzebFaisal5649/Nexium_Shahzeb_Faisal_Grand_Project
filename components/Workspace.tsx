"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ApiError, api, errorText } from "@/lib/api-client";
import type { User, Workspace } from "@/lib/types";

interface Value {
  user: User;
  data: Workspace;
  setUser: (user: User) => void;
  reload: () => Promise<void>;
  /** Makes a change on the server, then refreshes. Returns the result, or null after showing why it failed. */
  run: <T>(change: () => Promise<T>) => Promise<T | null>;
  error: string;
  setError: (message: string) => void;
}

const Context = createContext<Value | null>(null);
export const useWorkspace = () => useContext(Context)!;

export function WorkspaceProvider({ children, fallback }: { children: React.ReactNode; fallback: (error: string) => React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<Workspace | null>(null);
  const [error, setError] = useState("");

  const signedOut = useCallback(
    () => router.replace(`/signin?next=${encodeURIComponent(window.location.pathname + window.location.search)}`),
    [router],
  );

  const reload = useCallback(async () => {
    try {
      setData(await api<Workspace>("workspace"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) signedOut();
      else setError(errorText(e));
    }
  }, [signedOut]);

  useEffect(() => {
    void (async () => {
      try {
        const me = await api<{ user: User | null }>("me");
        if (!me.user) return signedOut();
        setUser(me.user);
        await reload();
      } catch (e) {
        setError(errorText(e));
      }
    })();
  }, [reload, signedOut]);

  const run = useCallback(
    async <T,>(change: () => Promise<T>) => {
      setError("");
      try {
        const result = await change();
        await reload();
        return result;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) signedOut();
        else setError(errorText(e));
        return null;
      }
    },
    [reload, signedOut],
  );

  if (!user || !data) return fallback(error);
  return <Context.Provider value={{ user, data, setUser, reload, run, error, setError }}>{children}</Context.Provider>;
}
