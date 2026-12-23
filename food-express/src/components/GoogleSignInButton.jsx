import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/authStore';

let gsiScriptPromise = null;

function loadGoogleIdentityScript() {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (!gsiScriptPromise) {
    gsiScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-google-gsi="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load Google script')), {
          once: true,
        });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.googleGsi = 'true';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Google Sign-In script'));
      document.head.appendChild(script);
    });
  }
  return gsiScriptPromise;
}

export default function GoogleSignInButton({ role = 'customer', onSuccess, onError }) {
  const { googleClientId, loginWithGoogle } = useAuth();
  const btnContainerRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const callbackRef = useRef({ role, onSuccess, onError, loginWithGoogle });
  useEffect(() => {
    callbackRef.current = { role, onSuccess, onError, loginWithGoogle };
  }, [role, onSuccess, onError, loginWithGoogle]);

  useEffect(() => {
    if (!googleClientId) return undefined;

    let cancelled = false;
    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !btnContainerRef.current || !window.google?.accounts?.id) return;

        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response) => {
            if (!response?.credential) {
              callbackRef.current.onError?.('Google did not return a sign-in credential.');
              return;
            }
            setBusy(true);
            try {
              const res = await callbackRef.current.loginWithGoogle({
                credential: response.credential,
                role: callbackRef.current.role,
              });
              callbackRef.current.onSuccess?.(res);
            } catch (err) {
              callbackRef.current.onError?.(err?.message || 'Google sign-in failed.');
            } finally {
              setBusy(false);
            }
          },
        });

        btnContainerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(btnContainerRef.current, {
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width: 320,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          callbackRef.current.onError?.(err?.message || 'Could not load Google Sign-In.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [googleClientId]);

  if (!googleClientId) {
    return (
      <button
        type="button"
        onClick={() =>
          onError?.(
            'Google Sign-In is not configured yet. Add your Google Client ID to config/secrets.php.'
          )
        }
        style={styles.fallbackBtn}
      >
        <GoogleGlyph />
        <span>Sign in with Google</span>
      </button>
    );
  }

  return (
    <div style={styles.wrapper}>
      <div
        ref={btnContainerRef}
        style={{
          display: 'flex',
          justifyContent: 'center',
          opacity: busy ? 0.6 : 1,
          pointerEvents: busy ? 'none' : 'auto',
        }}
      />
    </div>
  );
}

function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c6.9 0 9.5-4.8 9.5-7.3 0-.5-.1-.9-.1-1.3H12z"
      />
    </svg>
  );
}

const styles = {
  wrapper: {
    display: 'flex',
    justifyContent: 'center',
    width: '100%',
    minHeight: '42px',
  },
  fallbackBtn: {
    width: '100%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '11px 14px',
    fontSize: '14px',
    fontWeight: '700',
    cursor: 'pointer',
  },
};
