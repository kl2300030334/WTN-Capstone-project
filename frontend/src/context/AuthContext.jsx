import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AuthAPI, NotificationAPI } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('finvault_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('finvault_token'));
  const [unreadCount, setUnreadCount] = useState(0);
  const [initializing, setInitializing] = useState(true);

  const refreshUnread = useCallback(async () => {
    if (!localStorage.getItem('finvault_token')) return;
    try {
      const { data } = await NotificationAPI.unreadCount();
      setUnreadCount(Number(data?.unreadCount || 0));
    } catch {
      // ignore if notification-service is temporarily down
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!token) {
        if (active) setInitializing(false);
        return;
      }
      try {
        const { data } = await AuthAPI.me();
        if (active) {
          setUser(data);
          localStorage.setItem('finvault_user', JSON.stringify(data));
          refreshUnread();
        }
      } catch (err) {
        if (err.response?.status === 401 && active) {
          localStorage.removeItem('finvault_token');
          localStorage.removeItem('finvault_user');
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setInitializing(false);
      }
    }
    verify();
    return () => { active = false; };
  }, [token, refreshUnread]);

  const login = async (email, password) => {
    const { data } = await AuthAPI.login({ email, password });
    localStorage.setItem('finvault_token', data.token);
    localStorage.setItem('finvault_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await AuthAPI.register(payload);
    localStorage.setItem('finvault_token', data.token);
    localStorage.setItem('finvault_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('finvault_token');
    localStorage.removeItem('finvault_user');
    setToken(null);
    setUser(null);
    setUnreadCount(0);
  };

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    isAdmin: user?.role === 'ADMIN',
    initializing,
    unreadCount,
    refreshUnread,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
