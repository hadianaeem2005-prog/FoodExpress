import { useCallback, useEffect, useState } from 'react';
import { Clock, MapPin, RefreshCw, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

function formatItems(items) {
  if (!Array.isArray(items) || items.length === 0) return 'Order items';
  return items
    .map((item) => `${item.quantity ?? item.qty ?? 1}x ${item.name || 'Dish'}`)
    .join(', ');
}

export default function OrderHistory() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await apiFetch('/orders.php?scope=history');
      const list = Array.isArray(data) ? data : data?.orders || [];
      setOrders(list);
    } catch (err) {
      setErrorMsg(`Failed to load order history: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const data = await apiFetch('/orders.php?scope=history');
        const list = Array.isArray(data) ? data : data?.orders || [];
        if (active) setOrders(list);
      } catch (err) {
        if (active) setErrorMsg(`Failed to load order history: ${err.message}`);
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <div style={styles.headerRow}>
          <div>
            <h1 style={styles.title}>
              Your Order <span style={{ color: 'var(--primary)' }}>History</span>
            </h1>
            <p style={styles.subtitle}>
              Review your previous and active orders placed from your customer account
            </p>
          </div>
          <button type="button" onClick={loadHistory} style={styles.refreshBtn}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        {loading ? (
          <div style={styles.emptyBox}>Loading your orders from MySQL...</div>
        ) : orders.length === 0 ? (
          <div style={styles.emptyBox}>
            You have not placed any orders yet.{' '}
            <Link to="/" style={{ color: 'var(--primary)', fontWeight: '700' }}>
              Browse Restaurants
            </Link>
          </div>
        ) : (
          <div style={styles.list}>
            {orders.map((order) => {
              const id = order.order_id ?? order.id;
              return (
                <div key={id} style={styles.card}>
                  <div style={styles.cardTop}>
                    <div>
                      <span style={styles.orderCode}>ORDER #FE-{id}</span>
                      <h3 style={styles.resName}>{order.restaurant_name || 'Restaurant'}</h3>
                      <div style={styles.metaRow}>
                        <Clock size={13} color="#9CA3AF" />
                        <span>{order.created_at || '—'}</span>
                      </div>
                    </div>
                    <span style={styles.statusBadge}>{order.status || 'Placed'}</span>
                  </div>

                  <div style={styles.itemsBox}>{formatItems(order.items)}</div>

                  <div style={styles.cardFooter}>
                    <div style={styles.totalText}>
                      Total:{' '}
                      <strong style={{ color: 'var(--primary)' }}>
                        Rs. {Number(order.total_amount || 0).toLocaleString()}
                      </strong>
                    </div>
                    <Link to={`/tracking/${id}`} style={styles.trackBtn}>
                      <MapPin size={14} /> Track Order <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', padding: '30px 20px 60px 20px' },
  wrapper: { maxWidth: '960px', margin: '0 auto' },
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' },
  title: { fontSize: '28px', fontWeight: '800', margin: '0 0 6px 0' },
  subtitle: { color: 'var(--text-muted)', fontSize: '14px', margin: 0 },
  refreshBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '8px 14px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  emptyBox: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '36px', textAlign: 'center', color: 'var(--text-muted)' },
  list: { display: 'flex', flexDirection: 'column', gap: '16px' },
  card: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '18px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' },
  cardTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' },
  orderCode: { fontSize: '12px', fontWeight: '800', color: 'var(--primary)' },
  resName: { fontSize: '18px', fontWeight: '700', margin: '4px 0' },
  metaRow: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' },
  statusBadge: { backgroundColor: 'rgba(204, 255, 0, 0.14)', color: 'var(--primary)', border: '1px solid rgba(204, 255, 0, 0.35)', padding: '5px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '700' },
  itemsBox: { backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px', fontSize: '13px', color: 'var(--text-muted)' },
  cardFooter: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '12px', flexWrap: 'wrap', gap: '10px' },
  totalText: { fontSize: '14px', color: 'var(--text-muted)' },
  trackBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--primary)', color: '#000', textDecoration: 'none', padding: '8px 14px', borderRadius: '10px', fontSize: '13px', fontWeight: '700' },
};
