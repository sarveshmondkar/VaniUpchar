import { createContext, useContext, useEffect, useState, useCallback } from "react";
import api from "@/lib/apiClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadMe = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data.data);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  async function login(email, password) {
    const { data } = await api.post("/auth/login", { email, password });
    setUser(data.data.user);
    return data.data.user;
  }

  // Signs the new admin in, or returns { verificationRequired, email, emailSent } when the email must be confirmed first.
  async function registerInstitute(payload) {
    const { data } = await api.post("/auth/register", payload);
    if (data.data.user) setUser(data.data.user);
    return data.data;
  }

  async function logout() {
    try {
      await api.post("/auth/logout");
    } catch {
      /* ignore network errors on logout */
    }
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, isLoading, login, logout, registerInstitute, refreshUser: loadMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
