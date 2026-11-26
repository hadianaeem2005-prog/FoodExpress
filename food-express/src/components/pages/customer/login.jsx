import React, { useState } from 'react';
import { Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

const ROLE_ROUTES = {
  customer: '/',
  restaurant: '/owner',
  rider: '/rider',
  admin: '/admin',
};

export default function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState('customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const targetRoute = ROLE_ROUTES[role] || '/';

    try {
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
        localStorage.setItem('fe_user', JSON.stringify(res.user));
      }

      setFeedback({
        type: 'success',
        text: `Signed in as ${email.trim()} (${role}). Redirecting...`,
      });
      setTimeout(() => navigate(targetRoute), 400);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Could not sign in. Check your credentials and backend connection.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <Link to="/" style={styles.brandLogo}>
          Food <span style={{ color: 'var(--primary)' }}>Express</span>
        </Link>

        <h1 style={styles.title}>
          Welcome <span style={{ color: 'var(--primary)' }}>Back</span>
        </h1>
        <p style={styles.subtitle}>Sign in to access your FoodExpress account</p>

        {feedback && (
          <div
            style={{
              ...styles.banner,
              ...(feedback.type === 'error' ? styles.errorBanner : styles.successBanner),
            }}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              style={styles.select}
            >
              <option value="customer">Customer</option>
              <option value="restaurant">Restaurant Owner</option>
              <option value="rider">Delivery Rider</option>
              <option value="admin">Administrator</option>
            </select>
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>Email Address</label>
            <div style={styles.inputWrapper}>
              <Mail size={16} color="#9CA3AF" />
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>Password</label>
            <div style={styles.inputWrapper}>
              <Lock size={16} color="#9CA3AF" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={styles.input}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                style={styles.eyeBtn}
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={submitting} style={styles.submitBtn}>
            {submitting ? 'Signing In...' : 'Sign In'} <ArrowRight size={17} />
          </button>
        </form>

        <p style={styles.footerText}>
          Don&apos;t have an account?{' '}
          <Link to="/register" style={styles.link}>
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '30px 20px' },
  card: { width: '100%', maxWidth: '440px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '20px', padding: '32px' },
  brandLogo: { display: 'inline-block', fontSize: '20px', fontWeight: '800', color: 'var(--text-main)', textDecoration: 'none', marginBottom: '18px' },
  title: { fontSize: '28px', fontWeight: '800', margin: '0 0 6px 0' },
  subtitle: { fontSize: '14px', color: 'var(--text-muted)', margin: '0 0 22px 0' },
  banner: { padding: '12px 14px', borderRadius: '12px', fontSize: '13px', marginBottom: '18px', border: '1px solid' },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', borderColor: 'rgba(255, 107, 107, 0.4)', color: '#FF8585' },
  successBanner: { backgroundColor: 'rgba(204, 255, 0, 0.12)', borderColor: 'rgba(204, 255, 0, 0.4)', color: 'var(--primary)' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  fieldGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '13px', fontWeight: '600', color: 'var(--text-muted)' },
  select: { backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '11px 12px', fontSize: '14px', outline: 'none' },
  inputWrapper: { display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '0 12px' },
  input: { flex: 1, background: 'transparent', border: 'none', color: 'var(--text-main)', padding: '11px 0', fontSize: '14px', outline: 'none' },
  eyeBtn: { background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: '4px' },
  submitBtn: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', backgroundColor: 'var(--primary)', color: '#000', border: 'none', borderRadius: '12px', padding: '13px', fontSize: '15px', fontWeight: '800', cursor: 'pointer', marginTop: '6px' },
  footerText: { marginTop: '20px', fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center' },
  link: { color: 'var(--primary)', textDecoration: 'none', fontWeight: '700' },
};