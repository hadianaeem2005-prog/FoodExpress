import React, { useEffect, useState } from 'react';
import {
  DollarSign,
  ShoppingBag,
  Store,
  Bike,
  UserCheck,
  Activity,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

export default function AdminDashboard() {
  const [kpis, setKpis] = useState([]);
  const [topRestaurants, setTopRestaurants] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadAdminOverview() {
      try {
        const data = await apiFetch('/admin.php');
        if (!active || !data) return;

        const rawKpis = data.kpis || data;
        const pending = Number(rawKpis.pending_approvals ?? data.pending_count ?? 0) || 0;
        setPendingCount(pending);

        setKpis([
          {
            label: 'Gross Merchandise Value',
            value:
              typeof rawKpis.gmv === 'number'
                ? `Rs. ${rawKpis.gmv.toLocaleString()}`
                : rawKpis.gmv || 'Rs. 0',
            sub: rawKpis.gmv_sub || 'Platform gross volume',
            icon: DollarSign,
          },
          {
            label: 'Total Platform Orders',
            value: Number(rawKpis.total_orders ?? 0).toLocaleString(),
            sub: rawKpis.orders_sub || 'All orders recorded',
            icon: ShoppingBag,
          },
          {
            label: 'Active Restaurants',
            value: String(rawKpis.active_restaurants ?? 0),
            sub: rawKpis.restaurants_sub || `${pending} pending onboarding`,
            icon: Store,
          },
          {
            label: 'Active Riders',
            value: String(rawKpis.active_riders ?? 0),
            sub: rawKpis.riders_sub || 'Registered delivery fleet',
            icon: Bike,
          },
        ]);

        const list = Array.isArray(data.top_restaurants)
          ? data.top_restaurants
          : Array.isArray(data.restaurants)
          ? data.restaurants
          : [];

        setTopRestaurants(
          list.map((r, index) => ({
            id: r.restaurant_id ?? r.id ?? index,
            name: r.name || r.restaurant_name || 'Restaurant',
            city: r.city || r.area_name || '—',
            orders: Number(r.total_orders ?? r.orders ?? 0),
            gmv:
              typeof r.gmv === 'number'
                ? `Rs. ${r.gmv.toLocaleString()}`
                : r.gmv || 'Rs. 0',
            rating:
              r.avg_rating !== undefined && r.avg_rating !== null
                ? `${Number(r.avg_rating).toFixed(1)} ★`
                : r.rating || '—',
          }))
        );
      } catch (err) {
        if (active) {
          setError(`Failed to load admin overview from database: ${err.message}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAdminOverview();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        {/* Header */}
        <div style={styles.headerRow}>
          <div>
            <span style={styles.roleBadge}>PLATFORM ADMINISTRATOR</span>
            <h1 style={styles.title}>
              FoodExpress <span style={{ color: 'var(--primary)' }}>Command Center</span>
            </h1>
            <p style={styles.subtitle}>
              System-wide analytics, partner onboarding approvals, and live order oversight
            </p>
          </div>

          <div style={styles.actionGroup}>
            <Link to="/admin/onboarding" style={styles.secondaryBtn}>
              <UserCheck size={16} /> Onboarding Approvals ({pendingCount})
            </Link>
            <Link to="/admin/orders" style={styles.primaryBtn}>
              <Activity size={16} /> Order Monitor
            </Link>
          </div>
        </div>

        {error && <div style={styles.errorBanner}>{error}</div>}

        {/* KPI Cards */}
        {loading ? (
          <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
            Loading platform metrics from database...
          </p>
        ) : (
          <div style={styles.kpiGrid}>
            {kpis.map((kpi) => {
              const IconComponent = kpi.icon;
              return (
                <div key={kpi.label} style={styles.kpiCard}>
                  <div style={styles.kpiTop}>
                    <span style={styles.kpiLabel}>{kpi.label}</span>
                    <div style={styles.iconBox}>
                      <IconComponent size={18} color="#CCFF00" />
                    </div>
                  </div>
                  <div style={styles.kpiValue}>{kpi.value}</div>
                  <div style={styles.kpiSub}>{kpi.sub}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Top Restaurants Table */}
        <div style={styles.card}>
          <h3 style={styles.sectionTitle}>Top Performing Restaurants</h3>
          {loading ? (
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>Loading restaurant analytics...</p>
          ) : topRestaurants.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              No restaurant analytics rows returned from database yet.
            </p>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Restaurant</th>
                    <th style={styles.th}>City</th>
                    <th style={styles.th}>Total Orders</th>
                    <th style={styles.th}>Gross Sales</th>
                    <th style={styles.th}>Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {topRestaurants.map((res) => (
                    <tr key={res.id} style={styles.tr}>
                      <td style={styles.td}><strong>{res.name}</strong></td>
                      <td style={styles.td}>{res.city}</td>
                      <td style={styles.td}>{res.orders}</td>
                      <td style={{ ...styles.td, color: 'var(--primary)', fontWeight: '700' }}>{res.gmv}</td>
                      <td style={styles.td}>{res.rating}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', padding: '30px 20px 60px 20px' },
  wrapper: { maxWidth: '1150px', margin: '0 auto' },
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '28px' },
  roleBadge: { backgroundColor: 'rgba(204, 255, 0, 0.12)', color: 'var(--primary)', border: '1px solid rgba(204, 255, 0, 0.3)', padding: '4px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: '700' },
  title: { fontSize: '30px', fontWeight: '800', margin: '8px 0 4px 0' },
  subtitle: { color: 'var(--text-muted)', fontSize: '14px', margin: 0 },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  actionGroup: { display: 'flex', gap: '12px', flexWrap: 'wrap' },
  primaryBtn: { display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--primary)', color: '#000000', textDecoration: 'none', padding: '11px 18px', borderRadius: '12px', fontWeight: '700', fontSize: '14px' },
  secondaryBtn: { display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', textDecoration: 'none', padding: '11px 18px', borderRadius: '12px', fontWeight: '600', fontSize: '14px' },
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '18px', marginBottom: '24px' },
  kpiCard: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '20px' },
  kpiTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' },
  kpiLabel: { fontSize: '13px', color: 'var(--text-muted)', fontWeight: '600' },
  iconBox: { width: '36px', height: '36px', borderRadius: '10px', backgroundColor: 'rgba(204, 255, 0, 0.1)', display: 'flex', justifyContent: 'center', alignItems: 'center' },
  kpiValue: { fontSize: '25px', fontWeight: '800', marginBottom: '6px' },
  kpiSub: { fontSize: '12px', color: 'var(--primary)', fontWeight: '600' },
  card: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '18px', padding: '24px' },
  sectionTitle: { fontSize: '18px', fontWeight: '700', margin: '0 0 16px 0' },
  tableWrapper: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' },
  th: { padding: '12px', borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '13px' },
  tr: { borderBottom: '1px solid var(--border-color)' },
  td: { padding: '14px 12px', fontSize: '14px' },
};