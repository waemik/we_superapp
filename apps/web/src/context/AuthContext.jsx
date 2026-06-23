/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api';
import { wsClient } from '../ws';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Initialize Telegram WebApp
  useEffect(() => {
    try {
      if (window.Telegram && window.Telegram.WebApp) {
        window.Telegram.WebApp.ready();
        window.Telegram.WebApp.expand();
      }
    } catch (e) {
      console.error('Error initializing Telegram WebApp SDK:', e);
    }
  }, []);

  // Try auto-login on startup
  useEffect(() => {
    async function initAuth() {
      setIsLoading(true);
      setError(null);

      try {
        let initData = '';
        try {
          initData = window.Telegram?.WebApp?.initData || '';
        } catch (e) {
          console.warn('Telegram WebApp context not available:', e);
        }

        if (initData) {
          console.log('Telegram Mini App mode detected. Performing auto-auth...');
          const result = await api.authTelegram(initData);
          if (result.token && result.user) {
            localStorage.setItem('token', result.token);
            setToken(result.token);
            setUser(result.user);
            wsClient.connect(result.token);
          }
        } else if (token) {
          console.log('Browser mode detected. Using saved token to fetch profile...');
          try {
            const result = await api.authMe();
            setUser(result.user);
            wsClient.connect(token);
          } catch (err) {
            console.error('Session expired or invalid:', err);
            // Clear expired token
            localStorage.removeItem('token');
            setToken(null);
            setUser(null);
          }
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
        setError(err.message || 'Ошибка авторизации');
      } finally {
        setIsLoading(false);
      }
    }

    initAuth();
  }, [token]);

  const login = async (email, password) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await api.authLogin(email, password);
      localStorage.setItem('token', result.token);
      setToken(result.token);
      setUser(result.user);
      wsClient.connect(result.token);
      return result;
    } catch (err) {
      setError(err.message || 'Неверный email или пароль');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email, password, name) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await api.authRegister(email, password, name);
      localStorage.setItem('token', result.token);
      setToken(result.token);
      setUser(result.user);
      wsClient.connect(result.token);
      return result;
    } catch (err) {
      setError(err.message || 'Ошибка при регистрации');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    wsClient.disconnect();
  };

  const value = {
    user,
    token,
    isLoading,
    error,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
