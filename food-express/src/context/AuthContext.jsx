import { useCallback, useEffect, useState } from 'react';
import { apiFetch, setCsrfToken } from '../api/client';
import { AuthContext, getHomeRouteForRole } from './authStore';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [googleClientId, setGoogleClientId] = useState(
    import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
  );
  const [loading, setLoading] = useState(true);

  const syncStorage = useCallback((nextUser) => {
    if (nextUser) {
      localStorage.setItem('fe_user', JSON.stringify(nextUser));
    } else {
      localStorage.removeItem('fe_user');
    }
  }, []);

  const applySessionPayload = useCallback(
    (res) => {
      if (res?.csrf_token) {
        setCsrfToken(res.csrf_token);
      }
      if (res?.google_client_id) {
        setGoogleClientId(res.google_client_id);
      }
      if (res?.user) {
        setUser(res.user);
        syncStorage(res.user);
        return res.user;
      }
      return null;
    },
    [syncStorage]
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch('/me.php');
      if (res?.csrf_token) setCsrfToken(res.csrf_token);
      if (res?.google_client_id) setGoogleClientId(res.google_client_id);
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
        if (res?.csrf_token) setCsrfToken(res.csrf_token);
        if (res?.google_client_id) setGoogleClientId(res.google_client_id);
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
    async ({ role, identifier, email, password }) => {
      const res = await apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'login',
          role,
          identifier: (identifier ?? email ?? '').trim(),
          password,
        }),
      });
      applySessionPayload(res);
      return res;
    },
    [applySessionPayload]
  );

  const loginWithGoogle = useCallback(
    async ({ credential, role }) => {
      const res = await apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'google_login',
          credential,
          role,
        }),
      });
      applySessionPayload(res);
      return res;
    },
    [applySessionPayload]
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
      if (res?.user && !res?.requires_verification) {
        applySessionPayload(res);
      }
      return res;
    },
    [applySessionPayload]
  );

  const verifyEmail = useCallback(
    async ({ email, code }) => {
      const res = await apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'verify_email',
          email: email.trim(),
          code: code.trim(),
        }),
      });
      applySessionPayload(res);
      return res;
    },
    [applySessionPayload]
  );

  const resendCode = useCallback(async ({ email, purpose = 'email_verify' }) => {
    return apiFetch('/me.php', {
      method: 'POST',
      body: JSON.stringify({
        action: 'resend_code',
        email: email.trim(),
        purpose,
      }),
    });
  }, []);

  const forgotPassword = useCallback(async ({ email }) => {
    return apiFetch('/me.php', {
      method: 'POST',
      body: JSON.stringify({
        action: 'forgot_password',
        email: email.trim(),
      }),
    });
  }, []);

  const resetPassword = useCallback(
    async ({ email, code, password, confirm_password }) => {
      return apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'reset_password',
          email: email.trim(),
          code: code.trim(),
          password,
          confirm_password,
        }),
      });
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      const res = await apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'logout' }),
      });
      if (res?.csrf_token) setCsrfToken(res.csrf_token);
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
        googleClientId,
        login,
        loginWithGoogle,
        register,
        verifyEmail,
        resendCode,
        forgotPassword,
        resetPassword,
        logout,
        refreshUser,
        getHomeRouteForRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
