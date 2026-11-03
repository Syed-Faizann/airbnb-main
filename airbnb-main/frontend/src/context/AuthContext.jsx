import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import authService from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  // Check auth state from backend session
  const refreshUser = useCallback(async () => {
    try {
      const data = await authService.getMe();
      if (data && data.isLoggedIn && data.user) {
        setUser(data.user);
        setIsLoggedIn(true);
      } else {
        setUser(null);
        setIsLoggedIn(false);
      }
    } catch {
      setUser(null);
      setIsLoggedIn(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const data = await authService.login(email, password);
    if (data.success && data.user) {
      setUser(data.user);
      setIsLoggedIn(true);
    }
    return data;
  };

  const signup = async (userData) => {
    return await authService.signup(userData);
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setIsLoggedIn(false);
    }
  };

  const updateProfilePic = async (data) => {
    const res = await authService.updateProfilePic(data);
    if (res && res.success && res.user) {
      setUser(res.user);
    }
    return res;
  };

  const deleteProfilePic = async () => {
    const res = await authService.deleteProfilePic();
    if (res && res.success && res.user) {
      setUser(res.user);
    }
    return res;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn,
        loading,
        login,
        signup,
        logout,
        refreshUser,
        updateProfilePic,
        deleteProfilePic
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export default AuthContext;

