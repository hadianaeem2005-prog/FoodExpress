import React from 'react';
import { NavLink, Link } from 'react-router-dom';

const NAV_GROUPS = [
  {
    label: 'Customer',
    links: [
      { to: '/', label: 'Home', end: true },
      { to: '/menu', label: 'Menu' },
      { to: '/checkout', label: 'Checkout' },
      { to: '/tracking', label: 'Track Order' },
      { to: '/history', label: 'History' },
    ],
  },
  {
    label: 'Restaurant',
    links: [
      { to: '/owner', label: 'Dashboard', end: true },
      { to: '/owner/menu', label: 'Manage Menu' },
      { to: '/owner/orders', label: 'Orders' },
    ],
  },
  {
    label: 'Rider',
    links: [
      { to: '/rider', label: 'Dashboard', end: true },
      { to: '/rider/deliveries', label: 'Deliveries' },
    ],
  },
  {
    label: 'Admin',
    links: [
      { to: '/admin', label: 'Dashboard', end: true },
      { to: '/admin/onboarding', label: 'Onboarding' },
      { to: '/admin/orders', label: 'All Orders' },
    ],
  },
];

export default function Navbar() {
  return (
    <header style={styles.header}>
      <div style={styles.inner}>
        <Link to="/" style={styles.brand}>
          Food<span style={{ color: 'var(--primary)' }}>Express</span>
        </Link>

        <nav style={styles.nav} aria-label="Primary Navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} style={styles.group}>
              <span style={styles.groupLabel}>{group.label}:</span>
              <div style={styles.linkRow}>
                {group.links.map((item) => (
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
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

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
    gap: '6px',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '4px 8px',
  },
  groupLabel: {
    fontSize: '11px',
    fontWeight: '700',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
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
    fontSize: '12px',
    fontWeight: '600',
    padding: '4px 8px',
    borderRadius: '7px',
  },
  activeLink: {
    backgroundColor: 'rgba(204, 255, 0, 0.16)',
    color: 'var(--primary)',
  },
  authRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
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