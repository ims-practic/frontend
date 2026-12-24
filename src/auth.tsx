// Контекст авторизации: токен в localStorage, восстановление сессии через /api/auth/me,
// защита маршрутов и проверка ролей.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { api, clearToken, getToken, setToken } from "./api/client";
import type { RoleName, User } from "./api/types";

interface AuthContextValue {
  user: User | null;
  role: RoleName | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => getToken() !== null);

  // Восстановление сессии: если токен есть — запрашиваем пользователя.
  // На 401 клиент сам сбрасывает токен и редиректит на /login.
  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;
    api
      .me()
      .then((fetched) => {
        if (!cancelled) setUser(fetched);
      })
      .catch(() => {
        // Ошибка уже обработана клиентом (redirect) или Backend недоступен.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (username: string, password: string) => {
    const { access_token } = await api.login({ username, password });
    setToken(access_token);
    setUser(await api.me());
    setLoading(false);
  };

  const logout = () => {
    clearToken();
    setUser(null);
    location.href = "/login";
  };

  const value: AuthContextValue = { user, role: user?.role.name ?? null, loading, login, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth доступен только внутри AuthProvider.");
  return context;
}

// Защита маршрута: нет токена — переход на страницу входа.
export function RequireAuth({ children }: { children: ReactNode }) {
  if (!getToken()) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function hasRole(role: RoleName | null, ...allowed: RoleName[]): boolean {
  return role !== null && allowed.includes(role);
}

// Защита маршрута по ролям: нет прав — переход на Dashboard.
// Пока сессия восстанавливается (role ещё null), страницу не редиректим —
// иначе при прямом заходе на защищённый URL пользователь улетает на Dashboard.
export function RequireRole({ roles, children }: { roles: RoleName[]; children: ReactNode }) {
  const { role, loading } = useAuth();
  if (loading) return null;
  if (!hasRole(role, ...roles)) return <Navigate to="/" replace />;
  return <>{children}</>;
}