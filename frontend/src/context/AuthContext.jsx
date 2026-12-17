import React, { createContext, useContext, useState } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

/**
 * React Context Provider managing JWT authentication state, login, registration, and logout.
 * Restores token and user profile from localStorage on page reload.
 */
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('sc_token'));
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('sc_user');
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  /** Saves the JWT token and user object into both localStorage and React state. */
  const persistSession = (authData) => {
    localStorage.setItem('sc_token', authData.token);
    localStorage.setItem('sc_user', JSON.stringify(authData.user));
    setToken(authData.token);
    setUser(authData.user);
  };

  /** Calls POST /api/auth/login via API Gateway and starts an authenticated session. */
  const login = async (email, password) => {
    const response = await axiosClient.post('/api/auth/login', { email, password });
    persistSession(response.data);
    return response.data;
  };

  /** Calls POST /api/auth/register via API Gateway and logs in the new user. */
  const register = async (payload) => {
    const response = await axiosClient.post('/api/auth/register', payload);
    persistSession(response.data);
    return response.data;
  };

  /** Clears stored JWT credentials and resets authentication state. */
  const logout = () => {
    localStorage.removeItem('sc_token');
    localStorage.removeItem('sc_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, isAuthenticated: Boolean(token), login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Custom hook giving components access to `{ token, user, isAuthenticated, login, register, logout }`.
 */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
