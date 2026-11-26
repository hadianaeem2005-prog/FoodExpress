import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { AuthContext, getHomeRouteForRole } from './authStore';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const syncStorage = useCallback((nextUser) => {
    if (nextUser) {
      localStorage.setItem('fe_user', JSON.stringify(nextUser));
    } else {
      localStorage.removeItem('fe_user');
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch('/me.php');
      if (res?.authenticated && res?.user) {
        setUser(res.user);
        syncStorage(res.user);
        return res.user;
      }
      setUser(null);
      syncStorage(null);
      return null;
    } catch {
      setUser(null);
      syncStorage(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [syncStorage]);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const res = await apiFetch('/me.php');
        if (!active) return;
        if (res?.authenticated && res?.user) {
          setUser(res.user);
          syncStorage(res.user);
        } else {
          setUser(null);
          syncStorage(null);
        }
      } catch {
        if (active) {
          setUser(null);
          syncStorage(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadSession();
    return () => {
      active = false;
    };
  }, [syncStorage]);

  const login = useCallback(
    async ({ role, email, password }) => {
      const res = await apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'login',
          role,
          email: email.trim(),
          password,
        }),
      });
      if (res?.user) {
        setUser(res.user);
        syncStorage(res.user);
      }
      return res;
    },
    [syncStorage]
  );

  const register = useCallback(
    async (payload) => {
      const res = await apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'register',
          ...payload,
        }),
      });
      if (res?.user) {
        setUser(res.user);
        syncStorage(res.user);
      }
      return res;
    },
    [syncStorage]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'logout' }),
      });
    } finally {
      setUser(null);
      syncStorage(null);
    }
  }, [syncStorage]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        getHomeRouteForRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
