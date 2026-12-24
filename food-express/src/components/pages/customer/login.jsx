import { useEffect, useRef, useState } from 'react';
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
  Zap,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getHomeRouteForRole, useAuth } from '../../../context/authStore';
import GoogleSignInButton from '../../GoogleSignInButton';
import '../../../index.css';

const ROLE_OPTIONS = [
  {
    value: 'customer',
    label: 'Customer',
    shortLabel: 'Customer',
    desc: 'Order meals & rate kitchens',
    icon: ShoppingBag,
    demoEmail: 'ayesha@example.com',
    accent: '#CCFF00',        // Signature fresh electric lime
    accentBright: '#CCFF00',
    accentInk: '#0A0C10',
    eyebrow: 'Fast Local Delivery',
    headline: 'Fresh kitchens, delivered at midnight speed.',
    subcopy: 'Browse 14 curated restaurants, explore expanded menus, track orders live, and share verified reviews.',
    image: '/assets/images/foodexpress-poster.jpg',
    imageAlt: 'Gourmet burgers, wood-fired pizza, ramen, sushi, and BBQ skewers',
    pillText: 'Live in Lahore · Open Now',
    stats: [
      { value: '14', label: 'Kitchens' },
      { value: '140+', label: 'Dishes' },
      { value: '25m', label: 'Avg ETA' },
    ],
  },
  {
    value: 'restaurant',
    label: 'Restaurant',
    shortLabel: 'Restaurant',
    desc: 'Menu, orders & live kitchen',
    icon: Store,
    demoEmail: 'owner.cheezious@example.com',
    accent: '#10B981',        // Emerald & Gold hospitality theme (#0B0D14 / #0E1412)
    accentBright: '#D4AF37',
    accentInk: '#07130F',
    eyebrow: 'Partner Kitchen Console',
    headline: 'Power your kitchen with instant order flow.',
    subcopy: 'Accept tickets in real time, update dishes and stock availability, and track customer ratings.',
    image: '/assets/images/roles/role-restaurant.jpg',
    imageAlt: 'Chef plating a dish beside open kitchen flames',
    pillText: 'Kitchen Dispatch · Live Sync',
    strongLightning: true,
    stats: [
      { value: 'Live', label: 'Order Queue' },
      { value: '1-Tap', label: 'Menu Toggle' },
      { value: '4.8★', label: 'Avg Rating' },
    ],
  },
  {
    value: 'rider',
    label: 'Rider',
    shortLabel: 'Rider',
    desc: 'Pickups, routes & payouts',
    icon: Bike,
    demoEmail: 'hamza.rider@example.com',
    accent: '#0284C7',        // Standard logistics / courier sky blue
    accentBright: '#38BDF8',
    accentInk: '#FFFFFF',
    eyebrow: 'Courier Dispatch',
    headline: 'Smart pickups, faster routes, clear earnings.',
    subcopy: 'Go online in one tap, claim ready orders across Lahore zones, and complete deliveries smoothly.',
    image: '/assets/images/roles/role-rider.jpg',
    imageAlt: 'Night delivery motorcycle courier riding down wet city street',
    pillText: 'Courier Fleet · Zones Active',
    stats: [
      { value: '98%', label: 'On-Time' },
      { value: '6', label: 'Active Zones' },
      { value: 'Instant', label: 'Fee Tracking' },
    ],
  },
  {
    value: 'admin',
    label: 'Admin',
    shortLabel: 'Admin',
    desc: 'KPIs, onboarding & ops',
    icon: ShieldCheck,
    demoEmail: 'admin@foodexpress.pk',
    accent: '#4F46E5',        // Enterprise operations slate-indigo
    accentBright: '#A5B4FC',
    accentInk: '#FFFFFF',
    eyebrow: 'Platform Operations',
    headline: 'Total command over every kitchen and courier.',
    subcopy: 'Monitor GMV, approve restaurants and riders, oversee live orders, and keep quality standards high.',
    image: '/assets/images/roles/role-admin.jpg',
    imageAlt: 'Minimalist dark operations command desk at night',
    pillText: 'Ops HQ · System Healthy',
    stats: [
      { value: '360°', label: 'Visibility' },
      { value: 'RBAC', label: 'Protected' },
      { value: '24/7', label: 'Monitoring' },
    ],
  },
];

/**
 * Lightweight 60fps Canvas atmospheric motion layer layered over the Ken Burns role photo
 * so every role feels alive like a real looping cinema video without 404s or buffering.
 */
function CinematicAtmosphereCanvas({ role }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = width;
      canvas.height = height;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = role === 'rider' ? 38 : role === 'restaurant' ? 22 : role === 'admin' ? 18 : 26;
    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: role === 'restaurant' ? 22 + Math.random() * 48 : role === 'customer' ? 2 + Math.random() * 6 : 1.5 + Math.random() * 3,
      vx: role === 'rider' ? -3.2 - Math.random() * 4.5 : role === 'admin' ? 0.35 + Math.random() * 0.45 : (Math.random() - 0.5) * 0.35,
      vy: role === 'restaurant' ? -0.55 - Math.random() * 0.9 : role === 'rider' ? 0.4 + Math.random() * 0.8 : role === 'customer' ? -0.25 - Math.random() * 0.4 : 0.1 + Math.random() * 0.2,
      alpha: role === 'restaurant' ? 0.04 + Math.random() * 0.07 : 0.15 + Math.random() * 0.35,
      phase: (i * 0.7) % (Math.PI * 2),
      len: 40 + Math.random() * 90,
    }));

    const render = (ts) => {
      ctx.clearRect(0, 0, width, height);
      const t = ts * 0.001;

      if (role === 'restaurant') {
        // Soft rising kitchen steam wisps + gentle crimson ambiance shimmer
        for (const p of particles) {
          p.x += p.vx + Math.sin(t + p.phase) * 0.28;
          p.y += p.vy;
          if (p.y < -p.r * 2) {
            p.y = height + p.r;
            p.x = Math.random() * width * 0.82;
          }
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          grad.addColorStop(0, `rgba(255, 241, 242, ${p.alpha})`);
          grad.addColorStop(0.55, `rgba(251, 113, 133, ${p.alpha * 0.35})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (role === 'rider') {
        // Fast night-courier city light streaks moving across frame
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -p.len) {
            p.x = width + p.len;
            p.y = Math.random() * height;
          }
          const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.len, p.y - p.len * 0.12);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          grad.addColorStop(0.6, `rgba(56, 189, 248, ${p.alpha})`);
          grad.addColorStop(1, `rgba(224, 242, 254, ${p.alpha * 1.15})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = p.r * 0.55;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.len, p.y - p.len * 0.12);
          ctx.stroke();
        }
      } else if (role === 'admin') {
        // Sleek architectural drifting scan beam & subtle slate nodes
        const beamY = ((t * 42) % (height + 160)) - 80;
        const beamGrad = ctx.createLinearGradient(0, beamY - 60, 0, beamY + 60);
        beamGrad.addColorStop(0, 'rgba(165, 180, 252, 0)');
        beamGrad.addColorStop(0.5, 'rgba(165, 180, 252, 0.08)');
        beamGrad.addColorStop(1, 'rgba(165, 180, 252, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(0, beamY - 60, width, 120);

        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x > width + 10) p.x = -10;
          if (p.y > height + 10) p.y = -10;
          ctx.fillStyle = `rgba(165, 180, 252, ${p.alpha * (0.65 + 0.35 * Math.sin(t * 1.8 + p.phase))})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Customer: floating warm-lime culinary bokeh motes gently rising
        for (const p of particles) {
          p.x += p.vx + Math.sin(t * 0.9 + p.phase) * 0.2;
          p.y += p.vy;
          if (p.y < -20) {
            p.y = height + 20;
            p.x = Math.random() * width;
          }
          const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
          glow.addColorStop(0, `rgba(204, 255, 0, ${p.alpha * 0.85})`);
          glow.addColorStop(0.5, `rgba(248, 250, 252, ${p.alpha * 0.25})`);
          glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [role]);

  return <canvas ref={canvasRef} className="auth-motion-canvas" aria-hidden="true" />;
}

function LightningBoltOverlay({ burstId, isStrong, accent }) {
  if (burstId === 0) return null;

  return (
    <div
      key={burstId}
      className={`role-lightning-overlay${isStrong ? ' role-lightning-overlay--strong' : ''}`}
      style={{ '--role-accent-bright': accent }}
      aria-hidden="true"
    >
      <svg
        className="role-lightning-bolt"
        viewBox="0 0 180 600"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M118 0 L78 168 L112 162 L62 342 L98 332 L38 600"
          stroke={accent}
          strokeWidth={isStrong ? '2.6' : '1.8'}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M118 0 L78 168 L112 162 L62 342 L98 332 L38 600"
          stroke="#FFFFFF"
          strokeWidth={isStrong ? '1.1' : '0.75'}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.85"
        />
        {isStrong && (
          <path
            d="M84 198 L46 254 L66 258 L32 324"
            stroke={accent}
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.7"
          />
        )}
      </svg>
    </div>
  );
}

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
  const [createClicked, setCreateClicked] = useState(false);
  const [lightningBurst, setLightningBurst] = useState({ id: 0, strong: false });
  const [pulseActive, setPulseActive] = useState(false);
  const pulseTimerRef = useRef(null);
  const navTimerRef = useRef(null);

  const [feedback, setFeedback] = useState(() =>
    location.state?.notice ? { type: 'success', text: location.state.notice } : null
  );

  const selectedRoleMeta =
    ROLE_OPTIONS.find((item) => item.value === role) || ROLE_OPTIONS[0];

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);

  const triggerLightning = (nextRoleMeta) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    setLightningBurst((prev) => ({
      id: prev.id + 1,
      strong: Boolean(nextRoleMeta.strongLightning),
    }));
    setPulseActive(true);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => {
      setPulseActive(false);
    }, 390);
  };

  const handleSelectRole = (nextRole) => {
    const nextMeta =
      ROLE_OPTIONS.find((item) => item.value === nextRole) || ROLE_OPTIONS[0];
    const changed = nextRole !== role;
    setRole(nextRole);
    setFeedback(null);
    setUnverifiedEmail('');
    if (changed || nextMeta.strongLightning) {
      triggerLightning(nextMeta);
    }
  };

  const handleCreateAccountClick = (e) => {
    e.preventDefault();
    setCreateClicked(true);
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    navTimerRef.current = setTimeout(() => {
      navigate('/register', { state: { role: role === 'admin' ? 'customer' : role } });
    }, 140);
  };

  const fillDemoCredentials = () => {
    setIdentifier(selectedRoleMeta.demoEmail);
    setPassword('@1234567s');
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
      const rawMsg = String(err?.message || '');
      const isDbOffline =
        rawMsg.toLowerCase().includes('mysql') ||
        rawMsg.includes('2002') ||
        rawMsg.toLowerCase().includes('refused');

      setFeedback({
        type: 'error',
        text: isDbOffline
          ? 'MySQL database is offline. Start MySQL in the XAMPP Control Panel, then try signing in again.'
          : rawMsg || 'Could not sign in. Check your role, credentials, and backend connection.',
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

  const accentStyle = {
    '--role-accent': selectedRoleMeta.accent,
    '--role-accent-bright': selectedRoleMeta.accentBright,
    '--role-accent-ink': selectedRoleMeta.accentInk,
  };

  return (
    <div className="auth-split-shell" style={accentStyle}>
      {/* LEFT PANEL: Full-Bleed Animated Cinema Backdrop per Role */}
      <aside className="auth-left-media" aria-hidden="true">
        {ROLE_OPTIONS.map((opt) => (
          <img
            key={opt.value}
            src={opt.image}
            alt=""
            className={`auth-role-photo auth-role-photo--${opt.value}${
              role === opt.value ? ' auth-role-photo--active' : ''
            }`}
          />
        ))}

        <CinematicAtmosphereCanvas role={role} />

        <div className="auth-media-scrim" />

        <div className="auth-media-overlay">
          <div className="auth-media-topbar">
            <span className="auth-media-pill">
              <span className="auth-media-dot" />
              {selectedRoleMeta.pillText}
            </span>
          </div>

          <div className="auth-media-caption">
            <div className="auth-media-eyebrow">{selectedRoleMeta.eyebrow}</div>
            <h2 className="auth-media-headline">{selectedRoleMeta.headline}</h2>
            <p className="auth-media-sub">{selectedRoleMeta.subcopy}</p>

            <div className="auth-stat-strip">
              {selectedRoleMeta.stats.map((st, idx) => (
                <div key={st.label} style={styles.statGroup}>
                  {idx > 0 && <div style={styles.statDivider} />}
                  <div className="auth-stat-item">
                    <span className="auth-stat-value">{st.value}</span>
                    <span className="auth-stat-label">{st.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="auth-cinema-bar">
          <div className="auth-cinema-bar-fill" />
        </div>
      </aside>

      {/* RIGHT PANEL: Clean High-Contrast Login Column */}
      <section
        className={`auth-right-panel${pulseActive ? ' role-panel-pulse' : ''}`}
        aria-label="Sign in"
      >
        <LightningBoltOverlay
          burstId={lightningBurst.id}
          isStrong={lightningBurst.strong}
          accent={selectedRoleMeta.accentBright}
        />

        <div className="auth-right-inner">
          <div style={styles.topBrandRow}>
            <div style={styles.brandLogo}>
              Food
              <span style={{ color: selectedRoleMeta.accentBright, transition: 'color 0.25s ease' }}>
                Express
              </span>
            </div>
            <Link
              to="/register"
              onClick={handleCreateAccountClick}
              className={`auth-create-btn${createClicked ? ' is-clicked' : ''}`}
            >
              Create account
            </Link>
          </div>

          <h1 style={styles.title}>Sign in</h1>
          <p style={styles.subtitle}>
            Choose your workspace role to continue to your FoodExpress dashboard.
          </p>

          {feedback && (
            <div
              role="alert"
              style={{
                ...styles.banner,
                ...(feedback.type === 'error'
                  ? styles.errorBanner
                  : {
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      borderColor: selectedRoleMeta.accentBright,
                      color: selectedRoleMeta.accentBright,
                    }),
              }}
            >
              <div>{feedback.text}</div>
              {unverifiedEmail && (
                <div style={{ marginTop: '8px' }}>
                  <Link
                    to="/verify-email"
                    state={{ email: unverifiedEmail }}
                    style={{ ...styles.verifyInlineLink, color: selectedRoleMeta.accentBright }}
                  >
                    Verify {unverifiedEmail} now →
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} style={styles.form}>
            {/* Role Switcher */}
            <div style={styles.fieldGroup}>
              <div style={styles.labelRow}>
                <label style={styles.label}>Account role</label>
                <span
                  style={{
                    ...styles.activeRoleTag,
                    color: selectedRoleMeta.accentBright,
                  }}
                >
                  {selectedRoleMeta.strongLightning && <Zap size={11} />}
                  {selectedRoleMeta.label}
                </span>
              </div>

              <div
                style={styles.roleGrid}
                role="radiogroup"
                aria-label="Select account role"
              >
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = role === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleSelectRole(opt.value)}
                      className="role-switch-btn"
                      style={{
                        ...styles.roleBtn,
                        borderColor: active
                          ? selectedRoleMeta.accentBright
                          : 'var(--border-color)',
                        backgroundColor: active
                          ? 'rgba(255, 255, 255, 0.07)'
                          : 'var(--bg-surface)',
                        color: active ? '#FFFFFF' : 'var(--text-muted)',
                      }}
                    >
                      <Icon
                        size={15}
                        color={active ? selectedRoleMeta.accentBright : '#94A3B8'}
                      />
                      <span style={styles.roleBtnLabel}>{opt.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
              <div style={styles.roleHint}>{selectedRoleMeta.desc}</div>
            </div>

            {/* Demo Quick Fill */}
            <div style={styles.demoBar}>
              <span style={styles.demoText}>
                Demo: <strong style={styles.demoEmail}>{selectedRoleMeta.demoEmail}</strong>
              </span>
              <button
                type="button"
                onClick={fillDemoCredentials}
                style={{
                  ...styles.demoBtn,
                  borderColor: selectedRoleMeta.accentBright,
                  color: selectedRoleMeta.accentBright,
                }}
              >
                Autofill
              </button>
            </div>

            {/* Identifier */}
            <div style={styles.fieldGroup}>
              <label htmlFor="login-identifier" style={styles.label}>
                Email or phone number
              </label>
              <div className="auth-input-wrap" style={styles.inputWrapper}>
                <Mail size={16} color="#94A3B8" />
                <input
                  id="login-identifier"
                  type="text"
                  required
                  autoComplete="username"
                  placeholder={`${selectedRoleMeta.demoEmail} or 0300-1234567`}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>

            {/* Password */}
            <div style={styles.fieldGroup}>
              <div style={styles.labelRow}>
                <label htmlFor="login-password" style={styles.label}>
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  style={{ ...styles.forgotLink, color: selectedRoleMeta.accentBright }}
                >
                  Forgot password?
                </Link>
              </div>
              <div className="auth-input-wrap" style={styles.inputWrapper}>
                <Lock size={16} color="#94A3B8" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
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

            <button
              type="submit"
              disabled={submitting}
              className="auth-submit-btn"
              style={{
                ...styles.submitBtn,
                backgroundColor: selectedRoleMeta.accent,
                color: selectedRoleMeta.accentInk,
              }}
            >
              {submitting ? 'Signing in...' : `Continue as ${selectedRoleMeta.label}`}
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
            New to FoodExpress?{' '}
            <Link
              to="/register"
              onClick={handleCreateAccountClick}
              className={`auth-footer-create-link${createClicked ? ' is-clicked' : ''}`}
              style={{ color: selectedRoleMeta.accentBright }}
            >
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}

const styles = {
  topBrandRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '28px',
  },
  brandLogo: {
    fontSize: '21px',
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: '-0.02em',
  },
  title: {
    fontSize: '30px',
    fontWeight: '800',
    letterSpacing: '-0.025em',
    margin: '0 0 8px 0',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: '14px',
    color: 'var(--text-muted)',
    margin: '0 0 22px 0',
    lineHeight: '1.5',
  },
  banner: {
    padding: '12px 14px',
    borderRadius: '10px',
    fontSize: '13px',
    marginBottom: '18px',
    border: '1px solid',
    lineHeight: '1.45',
  },
  errorBanner: {
    backgroundColor: 'rgba(248, 113, 113, 0.1)',
    borderColor: 'rgba(248, 113, 113, 0.45)',
    color: '#FCA5A5',
  },
  verifyInlineLink: {
    fontWeight: '700',
    textDecoration: 'none',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '7px',
  },
  labelRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
  },
  label: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#CBD5E1',
    letterSpacing: '0.01em',
  },
  activeRoleTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '11px',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    transition: 'color 0.25s ease',
  },
  roleGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: '8px',
  },
  roleBtn: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '10px 6px',
    borderRadius: '10px',
    border: '1px solid',
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  roleBtnLabel: {
    fontSize: '11px',
    fontWeight: '700',
    whiteSpace: 'nowrap',
  },
  roleHint: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    minHeight: '16px',
  },
  demoBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '8px 12px',
    flexWrap: 'wrap',
  },
  demoText: {
    fontSize: '12px',
    color: 'var(--text-muted)',
  },
  demoEmail: {
    color: '#E2E8F0',
    fontWeight: '600',
  },
  demoBtn: {
    backgroundColor: 'transparent',
    border: '1px solid',
    borderRadius: '7px',
    padding: '4px 10px',
    fontSize: '11px',
    fontWeight: '700',
    cursor: 'pointer',
    transition: 'color 0.25s ease, border-color 0.25s ease',
  },
  forgotLink: {
    fontSize: '12px',
    textDecoration: 'none',
    fontWeight: '600',
    transition: 'color 0.25s ease',
  },
  inputWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '0 13px',
    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
  },
  input: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    color: '#FFFFFF',
    padding: '12px 0',
    fontSize: '14px',
    outline: 'none',
    minWidth: 0,
  },
  eyeBtn: {
    background: 'transparent',
    border: 'none',
    color: '#94A3B8',
    cursor: 'pointer',
    display: 'flex',
    padding: '4px',
  },
  submitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    border: 'none',
    borderRadius: '10px',
    padding: '13px',
    fontSize: '14px',
    fontWeight: '800',
    cursor: 'pointer',
    marginTop: '4px',
  },
  dividerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    margin: '18px 0',
  },
  dividerLine: {
    flex: 1,
    height: '1px',
    backgroundColor: 'var(--border-color)',
  },
  dividerText: {
    fontSize: '11px',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  footerText: {
    marginTop: '18px',
    fontSize: '13px',
    color: 'var(--text-muted)',
    textAlign: 'center',
  },
  statGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '28px',
  },
  statDivider: {
    width: '1px',
    height: '28px',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
};
