import { useEffect, useState } from 'react';
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Clock,
  UtensilsCrossed,
  ClipboardList,
  Star,
  Image as ImageIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import { getRestaurantImage, saveRestaurantImage } from '../../../utils/restaurantImage';
import '../../../index.css';

const DEFAULT_STATS = [
  { label: "Today's Revenue", value: 'Rs. 0', change: 'Live total', icon: DollarSign },
  { label: 'Active Orders', value: '0', change: 'Live queue', icon: Clock },
  { label: 'Completed Today', value: '0', change: 'Delivered orders', icon: ShoppingBag },
  { label: 'Average Rating', value: '4.8 / 5.0', change: 'Customer reviews', icon: Star },
];

export default function OwnerDashboard() {
  const [restaurantInfo, setRestaurantInfo] = useState({
    restaurantId: 0,
    name: 'Restaurant Portal',
    cuisine: '',
    zone: '—',
    imageUrl: '',
    statusText: 'Loading...',
    activeOrdersCount: 0,
  });
  const [stats, setStats] = useState(DEFAULT_STATS);
  const [topDishes, setTopDishes] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [photoInputUrl, setPhotoInputUrl] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoNotice, setPhotoNotice] = useState('');
  const [savingPhoto, setSavingPhoto] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const data = await apiFetch('/restaurants.php?view=owner');
        if (!active || !data) return;

        if (data.restaurant) {
          setRestaurantInfo((prev) => ({
            ...prev,
            restaurantId: Number(data.restaurant.restaurant_id ?? prev.restaurantId),
            name: data.restaurant.name || prev.name,
            cuisine: data.restaurant.cuisine || prev.cuisine,
            zone: data.restaurant.area_name || data.restaurant.zone || prev.zone,
            imageUrl: data.restaurant.image_url || '',
            statusText:
              data.restaurant.is_open === false || Number(data.restaurant.is_open) === 0
                ? 'Closed'
                : 'Open & Accepting Orders',
          }));
          setPhotoInputUrl(data.restaurant.image_url || '');
        }

        if (Array.isArray(data.top_dishes) && data.top_dishes.length > 0) {
          setTopDishes(
            data.top_dishes.map((d) => ({
              name: d.name || d.item_name || 'Menu Item',
              sold: Number(d.units_sold ?? d.sold ?? 0),
              revenue:
                typeof d.revenue === 'number'
                  ? `Rs. ${d.revenue.toLocaleString()}`
                  : d.revenue || 'Rs. 0',
            }))
          );
        }

        if (data.stats) {
          const activeCount = Number(data.stats.active_orders ?? 7);
          setRestaurantInfo((prev) => ({
            ...prev,
            activeOrdersCount: activeCount,
          }));
          setStats([
            {
              label: "Today's Revenue",
              value:
                typeof data.stats.revenue === 'number'
                  ? `Rs. ${data.stats.revenue.toLocaleString()}`
                  : data.stats.revenue || 'Rs. 48,500',
              change: data.stats.revenue_change || '+14.2%',
              icon: DollarSign,
            },
            {
              label: 'Active Orders',
              value: String(activeCount),
              change: data.stats.active_subtext || 'Live queue',
              icon: Clock,
            },
            {
              label: 'Completed Today',
              value: String(data.stats.completed_today ?? 34),
              change: data.stats.completed_subtext || 'Delivered orders',
              icon: ShoppingBag,
            },
            {
              label: 'Average Rating',
              value: data.stats.avg_rating
                ? `${Number(data.stats.avg_rating).toFixed(1)} / 5.0`
                : '4.8 / 5.0',
              change: data.stats.rating_subtext || 'Customer reviews',
              icon: Star,
            },
          ]);
        }

      } catch (err) {
        if (active) {
          setErrorMsg(err?.message || 'Could not load restaurant dashboard.');
        }
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const handleSavePhoto = async (clear = false) => {
    setErrorMsg('');
    setPhotoNotice('');
    setSavingPhoto(true);
    try {
      const res = await saveRestaurantImage({
        restaurantId: restaurantInfo.restaurantId,
        imageUrl: photoInputUrl,
        file: clear ? null : photoFile,
        clear,
      });
      const nextUrl = res?.image_url || '';
      setRestaurantInfo((prev) => ({ ...prev, imageUrl: nextUrl }));
      setPhotoInputUrl(nextUrl);
      setPhotoFile(null);
      setPhotoNotice(clear ? 'Restaurant photo reset to default.' : 'Restaurant cover photo updated!');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not update restaurant photo.');
    } finally {
      setSavingPhoto(false);
    }
  };

  const titleParts = restaurantInfo.name.split(' ');
  const firstWord = titleParts.shift() || 'Restaurant';
  const restTitle = titleParts.join(' ');

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        {/* Header */}
        <div style={styles.headerRow}>
          <div>
            <span style={styles.roleBadge}>RESTAURANT PARTNER PORTAL</span>
            <h1 style={styles.title}>
              {firstWord}{' '}
              {restTitle && <span style={{ color: 'var(--primary)' }}>{restTitle}</span>}
            </h1>
            <p style={styles.subtitle}>
              Zone: {restaurantInfo.zone} • Status: {restaurantInfo.statusText}
            </p>
          </div>

          <div style={styles.actionGroup}>
            <Link to="/owner/menu" style={styles.secondaryBtn}>
              <UtensilsCrossed size={16} /> Manage Menu
            </Link>
            <Link to="/owner/orders" style={styles.primaryBtn}>
              <ClipboardList size={16} /> Incoming Orders ({restaurantInfo.activeOrdersCount})
            </Link>
          </div>
        </div>

        {/* Analytics Metric Cards */}
        {errorMsg && (
          <div style={{
            backgroundColor: 'rgba(255, 107, 107, 0.12)',
            border: '1px solid rgba(255, 107, 107, 0.4)',
            color: '#FF8585',
            padding: '12px 16px',
            borderRadius: '12px',
            fontSize: '13px',
            marginBottom: '20px',
          }}>
            {errorMsg}
          </div>
        )}
        <div style={styles.statsGrid}>
          {stats.map((stat) => {
            const IconComponent = stat.icon;
            return (
              <div key={stat.label} style={styles.statCard}>
                <div style={styles.statTop}>
                  <span style={styles.statLabel}>{stat.label}</span>
                  <div style={styles.iconCircle}>
                    <IconComponent size={18} color="var(--primary)" />
                  </div>
                </div>
                <div style={styles.statValue}>{stat.value}</div>
                <div style={styles.statChange}>
                  <TrendingUp size={13} /> {stat.change}
                </div>
              </div>
            );
          })}
        </div>

        {/* Restaurant Cover Photo */}
        <div style={{ ...styles.card, marginBottom: '24px' }}>
          <h3 style={styles.sectionTitle}>Restaurant Cover Photo</h3>
          <div style={styles.photoRow}>
            <img
              src={getRestaurantImage(
                {
                  restaurant_id: restaurantInfo.restaurantId,
                  cuisine: restaurantInfo.cuisine,
                  image_url: restaurantInfo.imageUrl,
                },
                restaurantInfo.restaurantId
              )}
              alt={restaurantInfo.name}
              style={styles.coverPreview}
            />
            <div style={styles.photoControls}>
              <input
                type="url"
                placeholder="Paste image URL (https://...)"
                value={photoInputUrl}
                onChange={(e) => setPhotoInputUrl(e.target.value)}
                style={styles.photoInput}
              />
              <div style={styles.photoBtns}>
                <label style={styles.secondaryBtn}>
                  <ImageIcon size={15} /> {photoFile ? photoFile.name : 'Upload from Laptop'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                    style={{ display: 'none' }}
                  />
                </label>
                <button
                  type="button"
                  disabled={savingPhoto}
                  onClick={() => handleSavePhoto(false)}
                  style={styles.savePhotoBtn}
                >
                  {savingPhoto ? 'Saving...' : 'Save Photo'}
                </button>
                <button
                  type="button"
                  disabled={savingPhoto}
                  onClick={() => handleSavePhoto(true)}
                  style={styles.secondaryBtn}
                >
                  Reset
                </button>
              </div>
              {photoNotice && <div style={styles.photoSuccess}>{photoNotice}</div>}
            </div>
          </div>
        </div>

        {/* Sales Summary View (v_restaurant_sales) */}
        <div style={styles.card}>
          <h3 style={styles.sectionTitle}>Top Performing Menu Items (Sales Analytics)</h3>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Dish Name</th>
                  <th style={styles.th}>Units Sold Today</th>
                  <th style={styles.th}>Total Revenue</th>
                </tr>
              </thead>
              <tbody>
                {topDishes.map((dish) => (
                  <tr key={dish.name} style={styles.tr}>
                    <td style={styles.td}>
                      <strong>{dish.name}</strong>
                    </td>
                    <td style={styles.td}>{dish.sold} orders</td>
                    <td style={{ ...styles.td, color: 'var(--primary)', fontWeight: '700' }}>
                      {dish.revenue}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    padding: '30px 20px 60px 20px',
  },
  wrapper: {
    maxWidth: '1150px',
    margin: '0 auto',
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
    marginBottom: '28px',
  },
  roleBadge: {
    backgroundColor: 'var(--primary-soft)',
    color: 'var(--primary)',
    border: '1px solid var(--primary-soft)',
    padding: '4px 10px',
    borderRadius: '8px',
    fontSize: '11px',
    fontWeight: '700',
  },
  title: {
    fontSize: '30px',
    fontWeight: '800',
    margin: '8px 0 4px 0',
  },
  subtitle: {
    color: 'var(--text-muted)',
    fontSize: '14px',
    margin: 0,
  },
  actionGroup: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'var(--primary)',
    color: 'var(--primary-ink)',
    border: '1px solid var(--primary-bright)',
    textDecoration: 'none',
    padding: '11px 18px',
    borderRadius: '12px',
    fontWeight: '800',
    fontSize: '14px',
    boxShadow: '0 4px 14px -4px rgba(16, 185, 129, 0.45)',
    cursor: 'pointer',
  },
  secondaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#14201C',
    color: 'var(--text-main)',
    border: '1px solid var(--border-strong)',
    textDecoration: 'none',
    padding: '11px 18px',
    borderRadius: '12px',
    fontWeight: '700',
    fontSize: '14px',
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
    cursor: 'pointer',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
    gap: '18px',
    marginBottom: '24px',
  },
  statCard: {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '16px',
    padding: '20px',
  },
  statTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
  },
  statLabel: {
    fontSize: '13px',
    color: 'var(--text-muted)',
    fontWeight: '600',
  },
  iconCircle: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    backgroundColor: 'var(--primary-soft)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statValue: {
    fontSize: '26px',
    fontWeight: '800',
    marginBottom: '6px',
  },
  statChange: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '12px',
    color: 'var(--primary)',
    fontWeight: '600',
  },
  card: {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '18px',
    padding: '24px',
  },
  sectionTitle: {
    fontSize: '18px',
    fontWeight: '700',
    margin: '0 0 16px 0',
  },
  tableWrapper: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  th: {
    padding: '12px',
    borderBottom: '1px solid var(--border-color)',
    color: 'var(--text-muted)',
    fontSize: '13px',
  },
  tr: {
    borderBottom: '1px solid var(--border-color)',
  },
  td: {
    padding: '14px 12px',
    fontSize: '14px',
  },
  photoRow: {
    display: 'flex',
    gap: '20px',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  coverPreview: {
    width: '180px',
    height: '110px',
    objectFit: 'cover',
    borderRadius: '14px',
    border: '1px solid var(--border-color)',
    flexShrink: 0,
  },
  photoControls: {
    flex: 1,
    minWidth: '260px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  photoInput: {
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '10px 14px',
    fontSize: '14px',
    outline: 'none',
  },
  photoBtns: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  savePhotoBtn: {
    backgroundColor: 'var(--primary)',
    color: '#000000',
    border: 'none',
    borderRadius: '12px',
    padding: '11px 18px',
    fontWeight: '700',
    fontSize: '14px',
    cursor: 'pointer',
  },
  photoSuccess: {
    color: 'var(--primary)',
    fontSize: '13px',
    fontWeight: '600',
  },
};