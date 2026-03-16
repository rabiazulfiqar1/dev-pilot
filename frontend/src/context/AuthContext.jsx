"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { authApi } from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { email, userId }
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("id_token");
    if (token) {
      try {
        // Decode JWT payload (no verification — Cognito already verified it)
        const payload = JSON.parse(atob(token.split(".")[1]));
        setUser({
          email: payload.email,
          userId: payload.sub || payload["cognito:username"],
        });
      } catch {
        localStorage.removeItem("id_token");
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    await authApi.login(email, password);
    const token = localStorage.getItem("id_token");
    if (!token) throw new Error("Login failed: no token received");
    const payload = JSON.parse(atob(token.split(".")[1]));
    setUser({
      email: payload.email,
      userId: payload.sub || payload["cognito:username"],
    });
  };

  const logout = () => {
    authApi.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
