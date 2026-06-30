import { createContext, PropsWithChildren, useContext, useEffect, useState } from "react";
import { getMe, login as loginRequest } from "../api/authApi";
import type { LoginPayload, User } from "../types/auth";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setLoading(false);
      return;
    }
    getMe().then(setUser).finally(() => setLoading(false));
  }, []);

  async function login(payload: LoginPayload) {
    const token = await loginRequest(payload);
    localStorage.setItem("access_token", token.access_token);
    setUser(await getMe());
  }

  function logout() {
    localStorage.removeItem("access_token");
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
