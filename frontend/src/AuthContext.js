import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { authAPI } from "./api";

/* ────────────────────────────────────
   Auth Context — connects to FastAPI backend
   ──────────────────────────────────── */

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("symptocare_user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  // Validate token on mount — auto-logout if token is stale/invalid
  useEffect(() => {
    const token = localStorage.getItem("symptocare_token");
    if (token && user) {
      authAPI.getProfile().catch(() => {
        // Token is invalid or expired — clear everything
        authAPI.logout();
        setUser(null);
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await authAPI.login(email, password);
    setUser(data.user);
    return data;
  }, []);

  const signup = useCallback(async (name, email, password) => {
    const data = await authAPI.signup(name, email, password);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(() => {
    authAPI.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
