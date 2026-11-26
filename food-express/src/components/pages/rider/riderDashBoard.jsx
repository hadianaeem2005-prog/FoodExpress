import React, { useEffect, useState } from 'react';
import { Bike, DollarSign, CheckCircle, Star, MapPin, Navigation } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

export default function RiderDashboard() {
  const [isOnline, setIsOnline] = useState(true);
  const [riderInfo, setRiderInfo] = useState({
    name: 'Rider',
    zone: '—',
    vehicle: '—',
    activeCount: 0,
    routeSummary: 'Live delivery assignments from database',
  });
  const [stats, setStats] = useState([]);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;

    async function loadRiderData() {
      try {
        const [meRes, deliveriesRes] = await Promise.all([
          apiFetch('/me.php?role=rider').catch(() => null),
          apiFetch('/orders.php?scope=rider').catch(() => []),
        ]);

        if (!active) return;

        const rider = meRes?.rider || meRes?.user || meRes || {};
        const list = Array.isArray(deliveriesRes)
          ? deliveriesRes
          : deliveriesRes?.orders || deliveriesRes?.deliveries || [];

        const activeDeliveries = list.filter((d) => d.status !== 'Delivered' && d.status !== 'Cancelled');
        const completedDeliveries = list.filter((d) => d.status === 'Delivered');
        const totalFees = completedDeliveries.reduce(
          (sum, d) => sum + (Number(d.delivery_fee ?? d.fee ?? 0) || 0),
          0
        );

        const firstActive = activeDeliveries[0];
        const summaryText = firstActive
          ? `Pickup from ${firstActive.restaurant_name || firstActive.restaurant || 'Restaurant'} → ${
              firstActive.delivery_address || firstActive.dropoff_address || 'Drop-off address'
            }`
          : 'No active deliveries in queue right now';

        setRiderInfo({
          name: rider.full_name || rider.name || 'Delivery Rider',
          zone: rider.zone || rider.area_name || rider.city || 'Assigned Zone',
          vehicle: rider.vehicle_info || rider.vehicle || 'Registered Vehicle',
          activeCount: Number(meRes?.active_deliveries ?? activeDeliveries.length),
          routeSummary: summaryText,
        });

        if (rider.is_online !== undefined) {
          setIsOnline(Boolean(Number(rider.is_online)));
        }

        setStats([
          {
            label: 'Delivery Earnings',
            value:
              meRes?.stats?.earnings !== undefined
                ? typeof meRes.stats.earnings === 'number'
                  ? `Rs. ${meRes.stats.earnings.toLocaleString()}`
                  : meRes.stats.earnings
                : `Rs. ${totalFees.toLocaleString()}`,
            sub: meRes?.stats?.earnings_sub || 'From completed orders',
            icon: DollarSign,
          },
          {
            label: 'Completed Deliveries',
            value: String(meRes?.stats?.completed_deliveries ?? completedDeliveries.length),
            sub: meRes?.stats?.on_time_rate || 'Live order count',
            icon: CheckCircle,
          },
          {
            label: 'Rider Rating',
            value: rider.rating
              ? `${Number(rider.rating).toFixed(1)} / 5.0`
              : meRes?.stats?.rating
              ? `${Number(meRes.stats.rating).toFixed(1)} / 5.0`
              : 'N/A',
            sub: meRes?.stats?.rating_sub || 'Database rating',
            icon: Star,
          },
        ]);
      } catch (err) {
        if (active) setNotice(`Failed to load rider dashboard: ${err.message}`);
      }
    }

    loadRiderData();
    return () => {
      active = false;
    };
  }, []);

  const handleToggleOnline = async () => {
    const nextState = !isOnline;
    setIsOnline(nextState);
    setNotice('');

    try {
      await apiFetch('/me.php', {
        method: 'PATCH',
        body: JSON.stringify({
          action: 'toggle_rider_status',
          is_online: nextState ? 1 : 0,
        }),
      });
    } catch (err) {
      setIsOnline(!nextState);
      setNotice(`Could not update online status: ${err.message}`);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <div style={styles.headerRow}>
          <div>
            <span style={styles.roleBadge}>RIDER CONSOLE</span>
            <h1 style={styles.title}>
              Welcome, <span style={{ color: 'var(--primary)' }}>{riderInfo.name}</span>
            </h1>
            <p style={styles.subtitle}>
              Zone: {riderInfo.zone} • Vehicle: {riderInfo.vehicle}
            </p>
          </div>

          <div style={styles.topControls}>
            <button
              type="button"
              onClick={handleToggleOnline}
              style={{
                ...styles.statusToggle,
                backgroundColor: isOnline ? 'rgba(204, 255, 0, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                color: isOnline ? '#CCFF00' : '#F87171',
                borderColor: isOnline ? '#CCFF00' : '#F87171',
              }}
            >
              ● {isOnline ? 'Online & Available' : 'Offline'}
            </button>

            <Link to="/rider/deliveries" style={styles.primaryBtn}>
              <Navigation size={16} /> Assigned Deliveries ({riderInfo.activeCount})
            </Link>
          </div>
        </div>

        {notice && <div style={styles.noticeBanner}>{notice}</div>}

        <div style={styles.statsGrid}>
          {stats.map((item) => {
            const IconComponent = item.icon;
            return (
              <div key={item.label} style={styles.statCard}>
                <div style={styles.statTop}>
                  <span style={styles.statLabel}>{item.label}</span>
                  <div style={styles.iconCircle}>
                    <IconComponent size={18} color="#CCFF00" />
                  </div>
                </div>
                <div style={styles.statValue}>{item.value}</div>
                <div style={styles.statSub}>{item.sub}</div>
              </div>
            );
          })}
        </div>

        <div style={styles.dispatchBanner}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={styles.bikeBox}>
              <Bike size={24} color="#000000" />
            </div>
            <div>
              <h3 style={{ margin: '0 0 4px 0', fontSize: '17px' }}>
                You have {riderInfo.activeCount} active delivery assignments
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                <MapPin size={13} style={{ verticalAlign: 'middle' }} /> {riderInfo.routeSummary}
              </p>
            </div>
          </div>

          <Link to="/rider/deliveries" style={styles.dispatchBtn}>
            Open Delivery Queue →
          </Link>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', padding: '30px 20px 60px 20px' },
  wrapper: { maxWidth: '1100px', margin: '0 auto' },
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '28px' },
  roleBadge: { backgroundColor: 'rgba(204, 255, 0, 0.12)', color: 'var(--primary)', border: '1px solid rgba(204, 255, 0, 0.3)', padding: '4px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: '700' },
  title: { fontSize: '30px', fontWeight: '800', margin: '8px 0 4px 0' },
  subtitle: { color: 'var(--text-muted)', fontSize: '14px', margin: 0 },
  topControls: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' },
  statusToggle: { border: '1px solid', padding: '10px 16px', borderRadius: '12px', fontWeight: '700', fontSize: '13px', cursor: 'pointer' },
  primaryBtn: { display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--primary)', color: '#000000', textDecoration: 'none', padding: '11px 18px', borderRadius: '12px', fontWeight: '700', fontSize: '14px' },
  noticeBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '18px', marginBottom: '24px' },
  statCard: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '22px' },
  statTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' },
  statLabel: { fontSize: '13px', color: 'var(--text-muted)', fontWeight: '600' },
  iconCircle: { width: '36px', height: '36px', borderRadius: '10px', backgroundColor: 'rgba(204, 255, 0, 0.1)', display: 'flex', justifyContent: 'center', alignItems: 'center' },
  statValue: { fontSize: '28px', fontWeight: '800', marginBottom: '6px' },
  statSub: { fontSize: '12px', color: 'var(--primary)', fontWeight: '600' },
  dispatchBanner: { backgroundColor: 'var(--bg-card)', border: '1px solid rgba(204, 255, 0, 0.35)', borderRadius: '18px', padding: '22px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' },
  bikeBox: { width: '48px', height: '48px', borderRadius: '12px', backgroundColor: 'var(--primary)', display: 'flex', justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  dispatchBtn: { backgroundColor: 'var(--primary)', color: '#000000', textDecoration: 'none', padding: '11px 18px', borderRadius: '12px', fontWeight: '700', fontSize: '14px' },
};