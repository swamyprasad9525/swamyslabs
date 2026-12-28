import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

const AdminContext = createContext(null);

const STORAGE_KEY = 'swamylabs_admin_token';
const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export function AdminProvider({ children }) {
  const [token, setToken] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) || null; }
    catch { return null; }
  });

  const activeToken = useRef(token);
  const isAdmin = Boolean(token);
  const setSession = useCallback((nextToken) => {
    activeToken.current = nextToken;
    try {
      if (nextToken) localStorage.setItem(STORAGE_KEY, nextToken);
      else localStorage.removeItem(STORAGE_KEY);
    } catch { /* In restricted browsers, use the in-memory session. */ }
    setToken(nextToken);
  }, []);

  const login = useCallback(async (password) => {
    const res = await fetch(`${API_BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Staff sign-in is temporarily unavailable. Try again.');
    if (typeof data.token !== 'string' || !data.token.trim()) {
      throw new Error('The server did not start a staff session. Try again.');
    }

    setSession(data.token);
    return data.token;
  }, [setSession]);

  const logout = useCallback(() => setSession(null), [setSession]);

  /** Authenticated fetch — injects Bearer token automatically */
  const authFetch = useCallback(async (url, options = {}) => {
    const res = await fetch(`${API_BASE}${url}`, {
      ...options,
      headers: {
        ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
    // A download or background request can be the first to notice an expired session.
    // Avoid clearing a newer session if an older request finished after signing in again.
    if (res.status === 401 && activeToken.current === token) setSession(null);
    return res;
  }, [token, setSession]);

  return (
    <AdminContext.Provider value={{ isAdmin, token, login, logout, authFetch }}>
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used inside <AdminProvider>');
  return ctx;
}
