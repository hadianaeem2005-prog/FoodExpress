import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  ChefHat,
  Bike,
  PackageCheck,
  Phone,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { useLocation, useParams } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

const STAGES = [
  { title: 'Placed', desc: 'Order received by FoodExpress', icon: Clock },
  { title: 'Confirmed', desc: 'Restaurant accepted your order', icon: CheckCircle2 },
  { title: 'Preparing', desc: 'Kitchen is preparing your meal', icon: ChefHat },
  { title: 'Out for Delivery', desc: 'Rider is on the way to you', icon: Bike },
  { title: 'Delivered', desc: 'Order delivered', icon: PackageCheck },
];

function statusToStepIndex(status) {
  const idx = STAGES.findIndex(
    (s) => s.title.toLowerCase() === String(status || '').toLowerCase()
  );
  return idx >= 0 ? idx : 0;
}

export default function OrderTracking() {
  const { orderId: paramOrderId } = useParams();
  const location = useLocation();
  const stateData = location.state || {};
  const targetOrderId = paramOrderId || stateData.orderId || '';

  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [orderInfo, setOrderInfo] = useState({
    rawId: targetOrderId || null,
    code: targetOrderId ? `ORDER #FE-${targetOrderId}` : 'LIVE ORDER',
    status: 'Placed',
    eta: '—',
    riderName: 'Awaiting Rider Assignment',
    riderInitials: 'R',
    riderMeta: 'Rider details from database',
    deliveryAddress: stateData.address?.details || '—',
    updatedAt: '—',
  });

  const loadTracking = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const endpoint = targetOrderId
        ? `/orders.php?scope=tracking&order_id=${encodeURIComponent(targetOrderId)}`
        : '/orders.php?scope=tracking';
      const data = await apiFetch(endpoint);

      const activeOrder =
        data?.order ||
        (Array.isArray(data?.orders) ? data.orders[0] : null) ||
        (Array.isArray(data) ? data[0] : null);

      if (!activeOrder) {
        setErrorMsg('No active order found in the database.');
        return;
      }

      const rawId = activeOrder.order_id ?? activeOrder.id;
      const riderName = activeOrder.rider_name || 'Not assigned yet';
      const initials = riderName
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'R';

      setCurrentStep(statusToStepIndex(activeOrder.status));
      setOrderInfo({
        rawId,
        code: rawId ? `ORDER #FE-${rawId}` : 'ORDER',
        status: activeOrder.status || 'Placed',
        eta: activeOrder.eta || activeOrder.estimated_time || '25-35 mins',
        riderName,
        riderInitials: initials,
        riderMeta: activeOrder.rider_zone || activeOrder.vehicle_info || 'Assigned Rider',
        deliveryAddress:
          activeOrder.delivery_address || '—',
        updatedAt: activeOrder.updated_at || activeOrder.created_at || 'Live DB',
      });
    } catch (err) {
      setErrorMsg(`Failed to load live order status: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [targetOrderId]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const endpoint = targetOrderId
          ? `/orders.php?scope=tracking&order_id=${encodeURIComponent(targetOrderId)}`
          : '/orders.php?scope=tracking';
        const data = await apiFetch(endpoint);
        if (!active) return;

        const activeOrder =
          data?.order ||
          (Array.isArray(data?.orders) ? data.orders[0] : null) ||
          (Array.isArray(data) ? data[0] : null);

        if (!activeOrder) {
          setErrorMsg('No active order found in the database.');
          return;
        }

        const rawId = activeOrder.order_id ?? activeOrder.id;
        const riderName = activeOrder.rider_name || 'Not assigned yet';
        const initials = riderName
          .split(' ')
          .map((part) => part[0])
          .join('')
          .slice(0, 2)
          .toUpperCase() || 'R';

        setCurrentStep(statusToStepIndex(activeOrder.status));
        setOrderInfo({
          rawId,
          code: rawId ? `ORDER #FE-${rawId}` : 'ORDER',
          status: activeOrder.status || 'Placed',
          eta: activeOrder.eta || activeOrder.estimated_time || '25-35 mins',
          riderName,
          riderInitials: initials,
          riderMeta: activeOrder.rider_zone || activeOrder.vehicle_info || 'Assigned Rider',
          deliveryAddress: activeOrder.delivery_address || '—',
          updatedAt: activeOrder.updated_at || activeOrder.created_at || 'Live DB',
        });
      } catch (err) {
        if (active) setErrorMsg(`Failed to load live order status: ${err.message}`);
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [targetOrderId]);

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <div style={styles.headerRow}>
          <div>
            <span style={styles.orderBadge}>{orderInfo.code}</span>
            <h1 style={styles.title}>
              Live Order <span style={{ color: 'var(--primary)' }}>Tracking</span>
            </h1>
            <p style={styles.subtitle}>
              Status: <strong>{orderInfo.status}</strong> • Estimated Arrival:{' '}
              <strong>{orderInfo.eta}</strong>
            </p>
          </div>

          <button type="button" onClick={loadTracking} style={styles.refreshBtn}>
            <RefreshCw size={15} /> Refresh Status
          </button>
        </div>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        {loading ? (
          <div style={styles.card}>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              Loading live order status from MySQL...
            </p>
          </div>
        ) : (
          <>
            <div style={styles.card}>
              <div style={styles.progressWrapper}>
                {STAGES.map((stage, index) => {
                  const IconComponent = stage.icon;
                  const isCompleted = index <= currentStep;
                  const isCurrent = index === currentStep;

                  return (
                    <div key={stage.title} style={styles.stepItem}>
                      <div
                        style={{
                          ...styles.stepCircle,
                          backgroundColor: isCompleted
                            ? 'var(--primary)'
                            : 'var(--bg-dark)',
                          borderColor: isCompleted
                            ? 'var(--primary)'
                            : 'var(--border-color)',
                          boxShadow: isCurrent
                            ? '0 0 20px rgba(204, 255, 0, 0.5)'
                            : 'none',
                        }}
                      >
                        <IconComponent
                          size={20}
                          color={isCompleted ? '#000000' : '#9CA3AF'}
                        />
                      </div>
                      <div
                        style={{
                          ...styles.stepTitle,
                          color: isCompleted ? '#FFFFFF' : '#9CA3AF',
                        }}
                      >
                        {stage.title}
                      </div>
                      <div style={styles.stepTime}>
                        {isCompleted ? 'Reached' : 'Pending'}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={styles.liveBanner}>
                <strong>Current Status:</strong> {STAGES[currentStep].title} —{' '}
                {STAGES[currentStep].desc}
              </div>
            </div>

            <div style={styles.detailsGrid}>
              <div style={styles.card}>
                <h3 style={styles.sectionHeading}>Assigned Delivery Rider</h3>
                <div style={styles.riderBox}>
                  <div style={styles.riderAvatar}>{orderInfo.riderInitials}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '700', fontSize: '16px' }}>
                      {orderInfo.riderName}
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                      {orderInfo.riderMeta}
                    </div>
                  </div>
                  <span style={styles.callBadge}>
                    <Phone size={15} /> Dispatch
                  </span>
                </div>
                <div style={styles.deliveryDest}>
                  <MapPin size={16} color="#CCFF00" />
                  <span>Delivering to: {orderInfo.deliveryAddress}</span>
                </div>
              </div>

              <div style={styles.card}>
                <h3 style={styles.sectionHeading}>Database Status Record</h3>
                <div style={styles.logRow}>
                  <div>
                    <span style={styles.logStatus}>{orderInfo.status}</span>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {STAGES[currentStep].desc}
                    </div>
                  </div>
                  <span style={styles.logTimestamp}>{orderInfo.updatedAt}</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', padding: '30px 20px 60px 20px' },
  wrapper: { maxWidth: '1000px', margin: '0 auto' },
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' },
  orderBadge: { backgroundColor: 'rgba(204, 255, 0, 0.12)', color: 'var(--primary)', border: '1px solid rgba(204, 255, 0, 0.3)', padding: '4px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: '700' },
  title: { fontSize: '30px', fontWeight: '800', margin: '8px 0 4px 0' },
  subtitle: { color: 'var(--text-muted)', margin: 0, fontSize: '14px' },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  refreshBtn: { display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--primary)', color: '#000000', border: 'none', padding: '10px 18px', borderRadius: '12px', fontWeight: '700', fontSize: '13px', cursor: 'pointer' },
  card: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '18px', padding: '24px', marginBottom: '20px' },
  progressWrapper: { display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '24px' },
  stepItem: { flex: 1, minWidth: '110px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' },
  stepCircle: { width: '48px', height: '48px', borderRadius: '50%', border: '2px solid', display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '10px', transition: 'all 0.3s ease' },
  stepTitle: { fontSize: '13px', fontWeight: '700', marginBottom: '4px' },
  stepTime: { fontSize: '11px', color: 'var(--text-muted)' },
  liveBanner: { backgroundColor: 'rgba(204, 255, 0, 0.08)', border: '1px solid rgba(204, 255, 0, 0.25)', color: 'var(--primary)', padding: '12px 16px', borderRadius: '12px', fontSize: '14px', textAlign: 'center' },
  detailsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' },
  sectionHeading: { fontSize: '16px', fontWeight: '700', margin: '0 0 16px 0' },
  riderBox: { display: 'flex', alignItems: 'center', gap: '14px', backgroundColor: 'var(--bg-dark)', padding: '14px', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '14px' },
  riderAvatar: { width: '46px', height: '46px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: '#000000', fontWeight: '800', display: 'flex', justifyContent: 'center', alignItems: 'center' },
  callBadge: { display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'rgba(204, 255, 0, 0.15)', color: 'var(--primary)', border: '1px solid var(--primary)', padding: '8px 14px', borderRadius: '10px', fontWeight: '600', fontSize: '12px' },
  deliveryDest: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-muted)' },
  logRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-dark)', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border-color)' },
  logStatus: { fontWeight: '700', fontSize: '13px', color: 'var(--primary)' },
  logTimestamp: { fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'monospace' },
};