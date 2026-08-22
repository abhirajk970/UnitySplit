import React, { createContext, useState, useEffect } from 'react';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_API_URL } from '../config/api';

export const AuthContext = createContext(null);

const TOKEN_KEY = '@unitysplit_token';
const API_URL_KEY = '@unitysplit_api_url';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);

  useEffect(() => {
    loadStoredSession();
  }, []);

  const loadStoredSession = async () => {
    try {
      const storedUrl = await AsyncStorage.getItem(API_URL_KEY);
      const activeUrl = storedUrl || DEFAULT_API_URL;
      setApiUrl(activeUrl);
      axios.defaults.baseURL = activeUrl;

      const storedToken = await AsyncStorage.getItem(TOKEN_KEY);
      if (storedToken) {
        setToken(storedToken);
        axios.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;
        await fetchUser();
      } else {
        setLoading(false);
      }
    } catch (e) {
      console.error('Error loading stored session:', e);
      setLoading(false);
    }
  };

  const updateApiUrl = async (newUrl) => {
    try {
      await AsyncStorage.setItem(API_URL_KEY, newUrl);
      setApiUrl(newUrl);
      axios.defaults.baseURL = newUrl;
    } catch (e) {
      console.error('Error updating API URL:', e);
    }
  };

  const fetchUser = async () => {
    try {
      const res = await axios.get('/api/auth/me');
      const { success: _s, ...userData } = res.data;
      setUser(userData);
    } catch (err) {
      console.warn('Failed to fetch user profile, clearing session:', err.message);
      await logout();
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    const res = await axios.post('/api/auth/login', { email, password });
    const { success: _s, token: t, ...userData } = res.data;
    await AsyncStorage.setItem(TOKEN_KEY, t);
    axios.defaults.headers.common['Authorization'] = `Bearer ${t}`;
    setToken(t);
    setUser(userData);
  };

  const register = async (name, email, password) => {
    const res = await axios.post('/api/auth/register', { name, email, password });
    const { success: _s, token: t, ...userData } = res.data;
    await AsyncStorage.setItem(TOKEN_KEY, t);
    axios.defaults.headers.common['Authorization'] = `Bearer ${t}`;
    setToken(t);
    setUser(userData);
  };

  const googleLogin = async (idToken) => {
    const res = await axios.post('/api/auth/google', { idToken });
    const { success: _s, token: t, ...userData } = res.data;
    await AsyncStorage.setItem(TOKEN_KEY, t);
    axios.defaults.headers.common['Authorization'] = `Bearer ${t}`;
    setToken(t);
    setUser(userData);
  };

  const startDemo = async (name) => {
    const res = await axios.post('/api/auth/demo-session', { name });
    const { success: _s, token: t, ...userData } = res.data;
    await AsyncStorage.setItem(TOKEN_KEY, t);
    axios.defaults.headers.common['Authorization'] = `Bearer ${t}`;
    setToken(t);
    setUser(userData);
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      console.error('Error removing token:', e);
    }
    delete axios.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
  };

  const updateUser = (updatedData) => {
    setUser((prev) => (prev ? { ...prev, ...updatedData } : null));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        token,
        loading,
        apiUrl,
        updateApiUrl,
        login,
        register,
        googleLogin,
        startDemo,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
