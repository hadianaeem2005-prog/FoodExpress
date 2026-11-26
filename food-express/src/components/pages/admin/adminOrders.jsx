import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

const ORDER_STATUSES = ['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];

function normalizeAdminOrder(raw) {
  const rawId = raw.order_id ?? raw.id;
  return {
    rawId,
    displayId: `FE-${rawId}`,
    customer: raw.customer_name || raw.customer || `Customer #${raw.customer_id ?? ''}`,
    restaurant: raw.restaurant_name || raw.restaurant || `Restaurant #${raw.restaurant_id ?? ''}`,
    total: Number(raw.total_amount ?? raw.total ?? 0) || 0,
    status: raw.status || 'Placed',
    createdAt: raw.created_at || raw.order_date || '',
  };
}

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;

    async function loadAllOrders() {
      try {
        const data = await apiFetch('/orders.php?scope=admin').catch(() => apiFetch('/orders.php'));
        const list = Array.isArray(data) ? data : data?.orders || [];
        if (active) {
          setOrders(list.map(normalizeAdminOrder));
        }
      } catch (err) {
        if (active) {
          setNotice(`Failed to load orders from database: ${err.message}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAllOrders();
    return () => {
      active = false;
    };
  }, []);

  const handleStatusChange = async (rawId, nextStatus) => {
    setNotice('');
    try {
      await apiFetch('/orders.php', {
        method: 'PATCH',
        body: JSON.stringify({
          order_id: rawId,
          status: nextStatus,
        }),
      });
      setOrders((prev) =>
        prev.map((o) => (o.rawId === rawId ? { ...o, status: nextStatus } : o))
      );
    } catch (err) {
      setNotice(`Failed to update order #${rawId}: ${err.message}`);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <Link to="/admin" style={styles.backLink}>
          <ArrowLeft size={16} /> Back to Admin Dashboard
        </Link>

        <h1 style={styles.title}>
          Platform <span style={{ color: 'var(--primary)' }}>Order Monitor</span>
        </h1>
        <p style={styles.subtitle}>
          View and manage live order statuses across all restaurants in MySQL
        </p>

        {notice && <div style={styles.errorBanner}>{notice}</div>}

        <div style={styles.card}>
          {loading ? (
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>Loading orders from database...</p>
          ) : orders.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>No orders found in the database.</p>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Order</th>
                    <th style={styles.th}>Customer</th>
                    <th style={styles.th}>Restaurant</th>
                    <th style={styles.th}>Total</th>
                    <th style={styles.th}>Time</th>
                    <th style={styles.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.rawId} style={styles.tr}>
                      <td style={styles.td}><strong>#{order.displayId}</strong></td>
                      <td style={styles.td}>{order.customer}</td>
                      <td style={styles.td}>{order.restaurant}</td>
                      <td style={{ ...styles.td, color: 'var(--primary)', fontWeight: '700' }}>
                        Rs. {order.total.toLocaleString()}
                      </td>
                      <td style={styles.td}>{order.createdAt || '—'}</td>
                      <td style={styles.td}>
                        <select
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.rawId, e.target.value)}
                          style={styles.select}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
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
  backLink: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', textDecoration: 'none', fontSize: '14px', marginBottom: '14px' },
  title: { fontSize: '28px', fontWeight: '800', margin: '0 0 6px 0' },
  subtitle: { color: 'var(--text-muted)', fontSize: '14px', margin: '0 0 20px 0' },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  card: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '18px', padding: '22px' },
  tableWrapper: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' },
  th: { padding: '12px', borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '13px' },
  tr: { borderBottom: '1px solid var(--border-color)' },
  td: { padding: '12px', fontSize: '14px' },
  select: { backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '6px 10px', fontSize: '13px' },
};