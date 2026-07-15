import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogleMock: (googleId: string, name: string, email: string, avatar?: string) => Promise<void>;
  logout: () => void;
  updateProfile: (name: string, email: string) => Promise<void>;
  uploadAvatar: (file: File) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('photovault_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      if (token) {
        try {
          const response = await api.get('/auth/profile');
          setUser(response.data);
        } catch (error) {
          console.error('Failed to restore session:', error);
          logout();
        }
      }
      setLoading(false);
    };

    fetchProfile();
  }, [token]);

  const login = async (email: string, password: string, rememberMe: boolean) => {
    const response = await api.post('/auth/login', { email, password, rememberMe });
    const { token: userToken, user: userData } = response.data;
    localStorage.setItem('photovault_token', userToken);
    setToken(userToken);
    setUser(userData);
  };

  const register = async (name: string, email: string, password: string) => {
    const response = await api.post('/auth/register', { name, email, password });
    const { token: userToken, user: userData } = response.data;
    localStorage.setItem('photovault_token', userToken);
    setToken(userToken);
    setUser(userData);
  };

  const loginWithGoogleMock = async (googleId: string, name: string, email: string, avatar?: string) => {
    const response = await api.post('/auth/google-login', { googleId, name, email, avatar });
    const { token: userToken, user: userData } = response.data;
    localStorage.setItem('photovault_token', userToken);
    setToken(userToken);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('photovault_token');
    setToken(null);
    setUser(null);
  };

  const updateProfile = async (name: string, email: string) => {
    const response = await api.put('/auth/profile', { name, email });
    setUser(response.data);
  };

  const uploadAvatar = async (file: File) => {
    const formData = new FormData();
    formData.append('avatar', file);
    const response = await api.post('/auth/profile/avatar', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    setUser((prev) => (prev ? { ...prev, avatar: response.data.avatar } : null));
  };

  const deleteAccount = async () => {
    await api.delete('/auth/delete-account');
    logout();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        loginWithGoogleMock,
        logout,
        updateProfile,
        uploadAvatar,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
