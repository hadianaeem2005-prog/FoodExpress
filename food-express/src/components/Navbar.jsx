import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, User } from 'lucide-react';
import { ROLE_LABELS, getHomeRouteForRole, useAuth } from '../context/authStore';
import { useCart } from '../context/cartStore';

const ROLE_MENUS = {
  customer: [
    { to: '/', label: 'Home', end: true },
    { to: '/menu', label: 'Menu' },
    { to: '/reviews', label: 'Reviews' },
    { to: '/checkout', label: 'Checkout' },
    { to: '/tracking', label: 'Track Order' },
    { to: '/history', label: 'History' },
  ],
  restaurant: [
    { to: '/owner', label: 'Dashboard', end: true },
    { to: '/owner/menu', label: 'Manage Menu' },
    { to: '/owner/orders', label: 'Orders' },
    { to: '/reviews', label: 'Reviews' },
  ],
  rider: [
    { to: '/rider', label: 'Dashboard', end: true },
    { to: '/rider/deliveries', label: 'Deliveries' },
    { to: '/reviews', label: 'Reviews' },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', end: true },
    { to: '/admin/onboarding', label: 'Onboarding' },
    { to: '/admin/orders', label: 'All Orders' },
    { to: '/reviews', label: 'Reviews' },
  ],
};

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { totalItems, clearCart } = useCart();

  // Keep the split-screen login landing page completely clean and full-bleed
  if (!user && location.pathname === '/login') {
    return null;
  }

  const role = user?.role || null;
  const menuLinks = role ? ROLE_MENUS[role] || [] : [];
  const homePath = role ? getHomeRouteForRole(role) : '/login';

  const handleLogout = async () => {
    clearCart();
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header style={styles.header}>
      <div style={styles.inner}>
        <Link to={homePath} style={styles.brand}>
          Food<span style={{ color: 'var(--primary)' }}>Express</span>
        </Link>

        {user ? (
          <>
            <nav style={styles.nav} aria-label="Primary Navigation">
              <div style={styles.group}>
                <span style={styles.groupLabel}>
                  {ROLE_LABELS[role] || role}
                </span>
                <div style={styles.linkRow}>
                  {menuLinks.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      style={({ isActive }) => ({
                        ...styles.link,
                        ...(isActive ? styles.activeLink : null),
                      })}
                    >
                      {item.label}
                      {item.to === '/checkout' && totalItems > 0 ? ` (${totalItems})` : ''}
                    </NavLink>
                  ))}
                </div>
              </div>
            </nav>

            <div style={styles.authRow}>
              <div style={styles.userBadge}>
                <User size={14} color="var(--primary)" />
                <span style={styles.userName}>{user.full_name}</span>
                <span style={styles.rolePill}>{ROLE_LABELS[role] || role}</span>
              </div>
              <button type="button" onClick={handleLogout} style={styles.logoutBtn}>
                <LogOut size={14} /> Logout
              </button>
            </div>
          </>
        ) : (
          <div style={styles.authRow}>
            <NavLink
              to="/login"
              style={({ isActive }) => ({
                ...styles.link,
                ...(isActive ? styles.activeLink : null),
              })}
            >
              Login
            </NavLink>
            <NavLink
              to="/register"
              style={({ isActive }) => ({
                ...styles.registerBtn,
                ...(isActive ? styles.activeRegisterBtn : null),
              })}
            >
              Register
            </NavLink>
          </div>
        )}
      </div>
    </header>
  );
}

const styles = {
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 100,
    backgroundColor: 'rgba(15, 17, 21, 0.95)',
    backdropFilter: 'blur(8px)',
    borderBottom: '1px solid var(--border-color)',
    padding: '10px 18px',
  },
  inner: {
    maxWidth: '1360px',
    margin: '0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '14px',
    flexWrap: 'wrap',
  },
  brand: {
    fontSize: '20px',
    fontWeight: '800',
    color: 'var(--text-main)',
    textDecoration: 'none',
    letterSpacing: '-0.3px',
  },
  nav: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    flexWrap: 'wrap',
    flex: 1,
  },
  group: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '4px 10px',
  },
  groupLabel: {
    fontSize: '11px',
    fontWeight: '700',
    color: 'var(--primary)',
    textTransform: 'uppercase',
    letterSpacing: '0.4px',
  },
  linkRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    flexWrap: 'wrap',
  },
  link: {
    color: 'var(--text-main)',
    textDecoration: 'none',
    fontSize: '13px',
    fontWeight: '600',
    padding: '5px 10px',
    borderRadius: '7px',
  },
  activeLink: {
    backgroundColor: 'var(--primary-soft)',
    color: 'var(--primary)',
  },
  authRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
  },
  userBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '5px 10px',
  },
  userName: {
    fontSize: '12px',
    fontWeight: '700',
    color: 'var(--text-main)',
  },
  rolePill: {
    fontSize: '11px',
    fontWeight: '700',
    backgroundColor: 'var(--primary-soft)',
    color: 'var(--primary)',
    padding: '2px 7px',
    borderRadius: '6px',
  },
  logoutBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    color: '#FCA5A5',
    border: '1px solid rgba(239, 68, 68, 0.35)',
    fontSize: '12px',
    fontWeight: '700',
    padding: '6px 12px',
    borderRadius: '8px',
    cursor: 'pointer',
  },
  registerBtn: {
    backgroundColor: 'var(--primary)',
    color: '#000000',
    textDecoration: 'none',
    fontSize: '12px',
    fontWeight: '700',
    padding: '6px 12px',
    borderRadius: '8px',
  },
  activeRegisterBtn: {
    outline: '2px solid #ffffff',
  },
};
