import { useState } from 'react';
import {
  Mail,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  ShoppingBag,
  Store,
  Bike,
  ShieldCheck,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getHomeRouteForRole, useAuth } from '../../../context/authStore';
import GoogleSignInButton from '../../GoogleSignInButton';
import '../../../index.css';

const ROLE_OPTIONS = [
  {
    value: 'customer',
    label: 'Customer',
    desc: 'Browse restaurants & order food',
    icon: ShoppingBag,
    demoEmail: 'ayesha@example.com',
  },
  {
    value: 'restaurant',
    label: 'Restaurant Owner',
    desc: 'Manage menu & incoming orders',
    icon: Store,
    demoEmail: 'owner.cheezious@example.com',
  },
  {
    value: 'rider',
    label: 'Delivery Rider',
    desc: 'Accept pickups & deliver orders',
    icon: Bike,
    demoEmail: 'hamza.rider@example.com',
  },
  {
    value: 'admin',
    label: 'Admin',
    desc: 'Platform KPIs, approvals & orders',
    icon: ShieldCheck,
    demoEmail: 'admin@foodexpress.pk',
  },
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [role, setRole] = useState('customer');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [feedback, setFeedback] = useState(() =>
    location.state?.notice ? { type: 'success', text: location.state.notice } : null
  );

  const selectedRoleMeta =
    ROLE_OPTIONS.find((item) => item.value === role) || ROLE_OPTIONS[0];

  const handleSelectRole = (nextRole) => {
    setRole(nextRole);
    setFeedback(null);
    setUnverifiedEmail('');
  };

  const fillDemoCredentials = () => {
    setIdentifier(selectedRoleMeta.demoEmail);
    setPassword('123456');
    setFeedback(null);
    setUnverifiedEmail('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    setUnverifiedEmail('');

    try {
      const res = await login({
        role,
        identifier: identifier.trim(),
        password,
      });

      const actualRole = res?.user?.role || role;
      const targetRoute = getHomeRouteForRole(actualRole);

      setFeedback({
        type: 'success',
        text: `Signed in as ${res?.user?.full_name || identifier.trim()}. Opening ${selectedRoleMeta.label} portal...`,
      });
      navigate(targetRoute, { replace: true });
    } catch (err) {
      if (err?.data?.requires_verification && err?.data?.email) {
        setUnverifiedEmail(err.data.email);
      }
      setFeedback({
        type: 'error',
        text:
          err?.message ||
          'Could not sign in. Check your role, credentials, and backend connection.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = (res) => {
    const actualRole = res?.user?.role || role;
    navigate(getHomeRouteForRole(actualRole), { replace: true });
  };

  const handleGoogleError = (msg) => {
    setFeedback({ type: 'error', text: msg });
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.brandLogo}>
          Food <span style={{ color: 'var(--primary)' }}>Express</span>
        </div>

        <h1 style={styles.title}>
          Choose Your <span style={{ color: 'var(--primary)' }}>Role</span> &amp; Sign In
        </h1>
        <p style={styles.subtitle}>
          Select whether you are a Customer, Restaurant Owner, Rider, or Admin to open your dedicated dashboard
        </p>

        {feedback && (
          <div
            style={{
              ...styles.banner,
              ...(feedback.type === 'error' ? styles.errorBanner : styles.successBanner),
            }}
          >
            <div>{feedback.text}</div>
            {unverifiedEmail && (
              <div style={{ marginTop: '8px' }}>
                <Link
                  to="/verify-email"
                  state={{ email: unverifiedEmail }}
                  style={styles.verifyInlineLink}
                >
                  Verify {unverifiedEmail} now →
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.fieldGroup}>
            <label style={styles.label}>1. Select Account Role</label>
            <div style={styles.roleGrid}>
              {ROLE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = role === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelectRole(opt.value)}
                    style={{
                      ...styles.roleCard,
                      borderColor: active ? 'var(--primary)' : 'var(--border-color)',
                      backgroundColor: active
                        ? 'rgba(204, 255, 0, 0.12)'
                        : 'var(--bg-dark)',
                    }}
                  >
                    <div style={styles.roleTop}>
                      <Icon size={16} color={active ? '#CCFF00' : '#9CA3AF'} />
                      <span
                        style={{
                          ...styles.roleTitle,
                          color: active ? 'var(--primary)' : 'var(--text-main)',
                        }}
                      >
                        {opt.label}
                      </span>
                    </div>
                    <span style={styles.roleDesc}>{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={styles.demoBar}>
            <span style={styles.demoText}>
              Demo {selectedRoleMeta.label}: <strong>{selectedRoleMeta.demoEmail}</strong>
            </span>
            <button type="button" onClick={fillDemoCredentials} style={styles.demoBtn}>
              Use Demo
            </button>
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>2. Email or Phone Number</label>
            <div style={styles.inputWrapper}>
              <Mail size={16} color="#9CA3AF" />
              <input
                type="text"
                required
                placeholder={`${selectedRoleMeta.demoEmail} or 0300-1234567`}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.fieldGroup}>
            <div style={styles.labelRow}>
              <label style={styles.label}>3. Password</label>
              <Link to="/forgot-password" style={styles.forgotLink}>
                Forgot password?
              </Link>
            </div>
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
            {submitting ? 'Signing In...' : `Sign In as ${selectedRoleMeta.label}`}{' '}
            <ArrowRight size={17} />
          </button>
        </form>

        <div style={styles.dividerRow}>
          <span style={styles.dividerLine} />
          <span style={styles.dividerText}>or</span>
          <span style={styles.dividerLine} />
        </div>

        <GoogleSignInButton
          role={role === 'admin' ? 'customer' : role}
          onSuccess={handleGoogleSuccess}
          onError={handleGoogleError}
        />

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
  container: {
    minHeight: 'calc(100vh - 60px)',
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '30px 20px',
  },
  card: {
    width: '100%',
    maxWidth: '520px',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '20px',
    padding: '30px',
  },
  brandLogo: {
    display: 'inline-block',
    fontSize: '20px',
    fontWeight: '800',
    color: 'var(--text-main)',
    marginBottom: '12px',
  },
  title: { fontSize: '26px', fontWeight: '800', margin: '0 0 6px 0' },
  subtitle: {
    fontSize: '13px',
    color: 'var(--text-muted)',
    margin: '0 0 20px 0',
    lineHeight: '1.5',
  },
  banner: {
    padding: '12px 14px',
    borderRadius: '12px',
    fontSize: '13px',
    marginBottom: '18px',
    border: '1px solid',
  },
  errorBanner: {
    backgroundColor: 'rgba(255, 107, 107, 0.12)',
    borderColor: 'rgba(255, 107, 107, 0.4)',
    color: '#FF8585',
  },
  successBanner: {
    backgroundColor: 'rgba(204, 255, 0, 0.12)',
    borderColor: 'rgba(204, 255, 0, 0.4)',
    color: 'var(--primary)',
  },
  verifyInlineLink: {
    color: 'var(--primary)',
    fontWeight: '700',
    textDecoration: 'none',
  },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  fieldGroup: { display: 'flex', flexDirection: 'column', gap: '8px' },
  labelRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: { fontSize: '13px', fontWeight: '600', color: 'var(--text-muted)' },
  forgotLink: {
    fontSize: '12px',
    color: 'var(--primary)',
    textDecoration: 'none',
    fontWeight: '600',
  },
  roleGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '10px',
  },
  roleCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '4px',
    padding: '11px 12px',
    borderRadius: '12px',
    border: '1px solid',
    cursor: 'pointer',
    textAlign: 'left',
  },
  roleTop: { display: 'flex', alignItems: 'center', gap: '7px' },
  roleTitle: { fontSize: '13px', fontWeight: '700' },
  roleDesc: { fontSize: '11px', color: 'var(--text-muted)', lineHeight: '1.3' },
  demoBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    backgroundColor: 'rgba(204, 255, 0, 0.06)',
    border: '1px dashed rgba(204, 255, 0, 0.3)',
    borderRadius: '10px',
    padding: '8px 12px',
    flexWrap: 'wrap',
  },
  demoText: { fontSize: '12px', color: 'var(--text-muted)' },
  demoBtn: {
    backgroundColor: 'transparent',
    color: 'var(--primary)',
    border: '1px solid var(--primary)',
    borderRadius: '8px',
    padding: '4px 10px',
    fontSize: '11px',
    fontWeight: '700',
    cursor: 'pointer',
  },
  inputWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: 'var(--bg-dark)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '0 12px',
  },
  input: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    color: 'var(--text-main)',
    padding: '11px 0',
    fontSize: '14px',
    outline: 'none',
  },
  eyeBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    display: 'flex',
    padding: '4px',
  },
  submitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    backgroundColor: 'var(--primary)',
    color: '#000',
    border: 'none',
    borderRadius: '12px',
    padding: '13px',
    fontSize: '15px',
    fontWeight: '800',
    cursor: 'pointer',
    marginTop: '4px',
  },
  dividerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    margin: '16px 0',
  },
  dividerLine: {
    flex: 1,
    height: '1px',
    backgroundColor: 'var(--border-color)',
  },
  dividerText: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
  },
  footerText: {
    marginTop: '18px',
    fontSize: '13px',
    color: 'var(--text-muted)',
    textAlign: 'center',
  },
  link: { color: 'var(--primary)', textDecoration: 'none', fontWeight: '700' },
};
