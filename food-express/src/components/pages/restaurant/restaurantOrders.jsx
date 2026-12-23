import { useEffect, useState, useCallback } from 'react';
import { ArrowLeft, Check, XCircle, ChefHat, Bike, Clock, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

function formatOrderItems(raw) {
  const source = raw.items ?? raw.items_summary ?? raw.order_items ?? '';

  if (Array.isArray(source)) {
    if (source.length === 0) return 'Order items';
    return source
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const itemName = item.name || item.item_name || item.title || 'Item';
          const qty = item.quantity ?? item.qty ?? 1;
          return `${qty}x ${itemName}`;
        }
        return String(item);
      })
      .join(', ');
  }

  if (source && typeof source === 'object') {
    const itemName = source.name || source.item_name || source.title || 'Item';
    const qty = source.quantity ?? source.qty ?? 1;
    return `${qty}x ${itemName}`;
  }

  return typeof source === 'string' && source.trim() ? source : 'Order items';
}

function normalizeOrder(raw, idx) {
  const rawId = raw.order_id ?? raw.id ?? idx + 1;
  return {
    rawId,
    displayId: `FE-${rawId}`,
    customer:
      typeof raw.customer_name === 'string'
        ? raw.customer_name
        : typeof raw.customer === 'string'
        ? raw.customer
        : raw.customer?.name || 'Customer',
    time: String(raw.created_at || raw.time || '—'),
    items: formatOrderItems(raw),
    total: Number(raw.total_amount ?? raw.total ?? 0) || 0,
    status: String(raw.status || 'Placed'),
  };
}

export default function RestaurantOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await apiFetch('/orders.php?scope=restaurant');
      const list = Array.isArray(data) ? data : data?.orders || data?.data || [];
      setOrders(Array.isArray(list) ? list.map(normalizeOrder) : []);
    } catch (err) {
      setErrorMsg(`Failed to load restaurant orders from database: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const data = await apiFetch('/orders.php?scope=restaurant');
        const list = Array.isArray(data) ? data : data?.orders || data?.data || [];
        if (active) {
          setOrders(Array.isArray(list) ? list.map(normalizeOrder) : []);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(`Failed to load restaurant orders from database: ${err.message}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const updateOrderStatus = async (order, nextStatus) => {
    setNotice('');
    setErrorMsg('');
    const previousOrders = orders;

    setOrders((prev) =>
      prev.map((item) =>
        item.rawId === order.rawId ? { ...item, status: nextStatus } : item
      )
    );

    try {
      await apiFetch('/orders.php', {
        method: 'PATCH',
        body: JSON.stringify({
          order_id: order.rawId,
          status: nextStatus,
        }),
      });
      setNotice(`Order #${order.displayId} updated to "${nextStatus}".`);
    } catch (err) {
      setOrders(previousOrders);
      setErrorMsg(`Could not update order #${order.displayId}: ${err.message}`);
    }
  };

  const getBadgeStyle = (status) => {
    switch (status) {
      case 'Placed':
        return {
          backgroundColor: 'rgba(255, 193, 7, 0.15)',
          color: '#FFC107',
          border: '1px solid #FFC107',
        };
      case 'Confirmed':
        return {
          backgroundColor: 'rgba(59, 130, 246, 0.15)',
          color: '#60A5FA',
          border: '1px solid #60A5FA',
        };
      case 'Preparing':
        return {
          backgroundColor: 'var(--primary-soft)',
          color: 'var(--primary)',
          border: '1px solid var(--primary)',
        };
      case 'Out for Delivery':
      case 'Delivered':
        return {
          backgroundColor: 'rgba(34, 197, 94, 0.15)',
          color: '#4ADE80',
          border: '1px solid #4ADE80',
        };
      case 'Rejected':
      case 'Cancelled':
        return {
          backgroundColor: 'rgba(239, 68, 68, 0.15)',
          color: '#F87171',
          border: '1px solid #F87171',
        };
      default:
        return {};
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <div style={styles.topActionRow}>
          <Link to="/owner" style={styles.backLink}>
            <ArrowLeft size={16} /> Back to Owner Dashboard
          </Link>
          <button type="button" onClick={loadOrders} style={styles.refreshBtn}>
            <RefreshCw size={14} /> Refresh Orders
          </button>
        </div>

        <h1 style={styles.title}>
          Incoming Orders & <span style={{ color: 'var(--primary)' }}>Kitchen Queue</span>
        </h1>
        <p style={styles.subtitle}>
          Accept incoming orders, move dishes into preparation, and hand off to delivery riders
        </p>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}
        {notice && <div style={styles.noticeBanner}>{notice}</div>}

        {loading ? (
          <div style={styles.emptyBox}>Loading orders from MySQL...</div>
        ) : orders.length === 0 ? (
          <div style={styles.emptyBox}>No restaurant orders found in the database yet.</div>
        ) : (
          <div style={styles.ordersGrid}>
            {orders.map((order) => (
              <div key={order.rawId} style={styles.orderCard}>
                <div style={styles.cardTop}>
                  <div>
                    <span style={styles.orderId}>#{order.displayId}</span>
                    <h3 style={styles.customerName}>{order.customer}</h3>
                    <div style={styles.timeRow}>
                      <Clock size={13} color="#9CA3AF" />
                      <span>{order.time}</span>
                    </div>
                  </div>
                  <span style={{ ...styles.statusBadge, ...getBadgeStyle(order.status) }}>
                    {order.status}
                  </span>
                </div>

                <div style={styles.itemsBox}>{order.items}</div>

                <div style={styles.cardBottom}>
                  <div style={styles.totalText}>
                    Total: <span>Rs. {order.total.toLocaleString()}</span>
                  </div>

                  <div style={styles.btnGroup}>
                    {order.status === 'Placed' && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order, 'Rejected')}
                          style={styles.rejectBtn}
                        >
                          <XCircle size={15} /> Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order, 'Confirmed')}
                          style={styles.acceptBtn}
                        >
                          <Check size={15} /> Accept Order
                        </button>
                      </>
                    )}

                    {order.status === 'Confirmed' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order, 'Preparing')}
                        style={styles.acceptBtn}
                      >
                        <ChefHat size={15} /> Start Cooking
                      </button>
                    )}

                    {order.status === 'Preparing' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order, 'Out for Delivery')}
                        style={styles.acceptBtn}
                      >
                        <Bike size={15} /> Hand to Rider
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', padding: '30px 20px 60px 20px' },
  wrapper: { maxWidth: '1000px', margin: '0 auto' },
  topActionRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' },
  backLink: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', textDecoration: 'none', fontSize: '14px' },
  refreshBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '7px 12px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' },
  title: { fontSize: '28px', fontWeight: '800', margin: '0 0 6px 0' },
  subtitle: { color: 'var(--text-muted)', fontSize: '14px', margin: '0 0 20px 0' },
  errorBanner: { backgroundColor: 'rgba(239, 68, 68, 0.14)', border: '1px solid rgba(239, 68, 68, 0.45)', color: '#FCA5A5', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  noticeBanner: { backgroundColor: 'var(--primary-soft)', border: '1px solid var(--primary-soft)', color: 'var(--primary)', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  emptyBox: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '36px', textAlign: 'center', color: 'var(--text-muted)' },
  ordersGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' },
  orderCard: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '18px', padding: '22px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' },
  cardTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' },
  orderId: { fontSize: '12px', fontWeight: '800', color: 'var(--primary)' },
  customerName: { fontSize: '18px', fontWeight: '700', margin: '4px 0' },
  timeRow: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' },
  statusBadge: { padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '700' },
  itemsBox: { backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px', fontSize: '13px', color: 'var(--text-muted)', lineHeight: '1.5' },
  cardBottom: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '14px' },
  totalText: { fontSize: '14px', color: 'var(--text-muted)' },
  btnGroup: { display: 'flex', gap: '8px' },
  rejectBtn: { display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: 'rgba(239, 68, 68, 0.15)', color: '#F87171', border: '1px solid rgba(239, 68, 68, 0.35)', padding: '8px 12px', borderRadius: '10px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },
  acceptBtn: { display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: 'var(--primary)', color: '#000000', border: 'none', padding: '8px 14px', borderRadius: '10px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },
};