import React, { useEffect, useState } from 'react';
import { ArrowLeft, MapPin, Navigation, CheckCircle2, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

function normalizeDelivery(raw) {
  const rawId = raw.order_id ?? raw.id;
  return {
    rawId,
    displayId: `FE-${rawId}`,
    restaurant: raw.restaurant_name || raw.restaurant || 'Restaurant',
    pickupAddress: raw.pickup_address || raw.restaurant_address || 'Pickup address not specified',
    customer: raw.customer_name || raw.customer || 'Customer',
    phone: raw.customer_phone || raw.phone || 'N/A',
    dropoffAddress: raw.delivery_address || raw.dropoff_address || 'Drop-off address not specified',
    fee: Number(raw.delivery_fee ?? raw.fee ?? 0) || 0,
    status: raw.status || 'Confirmed',
  };
}

export default function AssignedDeliveries() {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDeliveries() {
      try {
        const data = await apiFetch('/orders.php?scope=rider');
        const list = Array.isArray(data) ? data : data?.orders || data?.deliveries || [];
        if (active) {
          setDeliveries(list.map(normalizeDelivery));
        }
      } catch (err) {
        if (active) {
          setNotice(`Could not load deliveries from database: ${err.message}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDeliveries();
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
      setDeliveries((prev) =>
        prev.map((d) => (d.rawId === rawId ? { ...d, status: nextStatus } : d))
      );
    } catch (err) {
      setNotice(`Failed to update delivery #${rawId}: ${err.message}`);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <Link to="/rider" style={styles.backLink}>
          <ArrowLeft size={16} /> Back to Rider Dashboard
        </Link>

        <h1 style={styles.title}>
          Assigned <span style={{ color: 'var(--primary)' }}>Deliveries</span>
        </h1>
        <p style={styles.subtitle}>
          Pick up orders from restaurants, head to customer drop-offs, and mark deliveries complete
        </p>

        {notice && <div style={styles.noticeBanner}>{notice}</div>}

        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading assigned deliveries...</p>
        ) : deliveries.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No assigned deliveries found in the database.</p>
        ) : (
          <div style={styles.list}>
            {deliveries.map((del) => (
              <div key={del.rawId} style={styles.card}>
                <div style={styles.cardHeader}>
                  <div>
                    <span style={styles.orderBadge}>#{del.displayId}</span>
                    <h3 style={styles.resTitle}>{del.restaurant}</h3>
                  </div>
                  <span style={styles.feeBadge}>Delivery Fee: Rs. {del.fee}</span>
                </div>

                <div style={styles.routeBox}>
                  <div style={styles.routeRow}>
                    <Package size={16} color="#CCFF00" />
                    <div>
                      <div style={styles.routeLabel}>PICKUP LOCATION</div>
                      <div style={styles.routeAddr}>{del.pickupAddress}</div>
                    </div>
                  </div>

                  <div style={styles.routeRow}>
                    <MapPin size={16} color="#4ADE80" />
                    <div>
                      <div style={styles.routeLabel}>
                        DROP-OFF • {del.customer} ({del.phone})
                      </div>
                      <div style={styles.routeAddr}>{del.dropoffAddress}</div>
                    </div>
                  </div>
                </div>

                <div style={styles.cardFooter}>
                  <span style={styles.currentStatus}>
                    Status: <strong style={{ color: 'var(--primary)' }}>{del.status}</strong>
                  </span>

                  {(del.status === 'Preparing' || del.status === 'Confirmed') && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(del.rawId, 'Out for Delivery')}
                      style={styles.pickupBtn}
                    >
                      <Navigation size={15} /> Pick Up Order
                    </button>
                  )}

                  {del.status === 'Out for Delivery' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(del.rawId, 'Delivered')}
                      style={styles.completeBtn}
                    >
                      <CheckCircle2 size={15} /> Mark Delivered
                    </button>
                  )}

                  {del.status === 'Delivered' && (
                    <span style={styles.doneLabel}>✓ Delivered</span>
                  )}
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
  wrapper: { maxWidth: '950px', margin: '0 auto' },
  backLink: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', textDecoration: 'none', fontSize: '14px', marginBottom: '14px' },
  title: { fontSize: '28px', fontWeight: '800', margin: '0 0 6px 0' },
  subtitle: { color: 'var(--text-muted)', fontSize: '14px', margin: '0 0 20px 0' },
  noticeBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  list: { display: 'flex', flexDirection: 'column', gap: '20px' },
  card: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '18px', padding: '22px' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' },
  orderBadge: { fontSize: '12px', fontWeight: '800', color: 'var(--primary)' },
  resTitle: { fontSize: '18px', fontWeight: '700', margin: '2px 0 0 0' },
  feeBadge: { backgroundColor: 'rgba(204, 255, 0, 0.12)', color: 'var(--primary)', border: '1px solid rgba(204, 255, 0, 0.3)', padding: '5px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '700' },
  routeBox: { display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '14px', marginBottom: '18px' },
  routeRow: { display: 'flex', alignItems: 'flex-start', gap: '10px' },
  routeLabel: { fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', letterSpacing: '0.4px' },
  routeAddr: { fontSize: '14px', marginTop: '2px' },
  cardFooter: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' },
  currentStatus: { fontSize: '13px', color: 'var(--text-muted)' },
  pickupBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--primary)', color: '#000000', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: '700', fontSize: '13px', cursor: 'pointer' },
  completeBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: '#22C55E', color: '#000000', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: '700', fontSize: '13px', cursor: 'pointer' },
  doneLabel: { color: '#4ADE80', fontWeight: '700', fontSize: '14px' },
};