import { useEffect, useState } from 'react';
import { Search, Star, Clock, ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import { getRestaurantImage } from '../../../utils/restaurantImage';
import '../../../index.css';

function formatDeliveryTime(item) {
  if (item.delivery_time) return item.delivery_time;
  if (item.time) return item.time;
  const mins = Number(item.delivery_time_mins);
  if (Number.isFinite(mins) && mins > 0) {
    return `${Math.max(10, mins - 5)}-${mins + 5} mins`;
  }
  return '25-35 mins';
}

function normalizeRestaurant(item, idx) {
  const rawRating = Number(item.avg_rating ?? item.rating ?? 0);
  const reviewCount = Number(item.review_count ?? 0);
  const isOpen = item.is_open === undefined ? true : Boolean(Number(item.is_open));
  const id = item.restaurant_id ?? item.id ?? idx + 1;

  return {
    id,
    name: item.name ?? item.title ?? `Restaurant #${id}`,
    cuisine: item.cuisine ?? item.area_name ?? item.city ?? 'Restaurant',
    area: item.area_name ?? '',
    rating: Number.isFinite(rawRating) && rawRating > 0 ? rawRating.toFixed(1) : 'N/A',
    reviewCount: Number.isFinite(reviewCount) && reviewCount > 0 ? reviewCount : 0,
    time: formatDeliveryTime(item),
    deliveryFee: Number(item.delivery_fee ?? 150),
    image: getRestaurantImage(item, idx),
    badge: item.badge ?? (isOpen ? 'Open Now' : 'Closed'),
  };
}

export default function Home() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('All');
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;

    async function loadRestaurants() {
      try {
        const data = await apiFetch('/restaurants.php');
        const list = Array.isArray(data) ? data : data?.restaurants || [];
        if (active) {
          setRestaurants(list.map(normalizeRestaurant));
        }
      } catch (err) {
        if (active) {
          setErrorMsg(`Failed to load restaurants from database: ${err.message}`);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadRestaurants();
    return () => {
      active = false;
    };
  }, []);

  const cuisineFilters = [
    'All',
    ...Array.from(
      new Set(
        restaurants
          .map((r) => String(r.cuisine).split(/[&,]/)[0].trim())
          .filter(Boolean)
      )
    ),
  ];

  const filteredRestaurants = restaurants.filter((r) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      r.name.toLowerCase().includes(q) ||
      r.cuisine.toLowerCase().includes(q) ||
      r.area.toLowerCase().includes(q);
    const matchesCuisine =
      selectedCuisine === 'All' ||
      r.cuisine.toLowerCase().includes(selectedCuisine.toLowerCase());
    return matchesSearch && matchesCuisine;
  });

  const goToMenu = (restaurant) => {
    navigate(`/menu/${restaurant.id}`, { state: { restaurant } });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    document.getElementById('restaurant-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div style={styles.container}>
      {/* Hero Section */}
      <header style={styles.hero}>
        <div style={styles.heroContent}>
          <div style={styles.eyebrow}>Lahore&apos;s Curated Kitchens</div>
          <h1 style={styles.heroTitle}>
            CRAVE YOUR <br />
            <span style={{ color: 'var(--primary)' }}>CRAVINGS</span> INSTANTLY!
          </h1>
          <p style={styles.heroSubtitle}>
            Freshly cooked meals from top-rated local restaurants, delivered fast to your doorstep.
          </p>
          <form onSubmit={handleSearchSubmit} style={styles.searchBarContainer}>
            <Search size={18} color="#94A3B8" style={{ marginLeft: '14px' }} />
            <input
              type="text"
              placeholder="Search restaurants, cuisines, or areas..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={styles.searchInput}
            />
            <button type="submit" style={styles.searchBtn}>Search</button>
          </form>
        </div>
        <div style={styles.heroImageContainer}>
          <img
            src="/assets/images/foodexpress-poster.jpg"
            alt="Curated selection of gourmet dishes"
            style={styles.heroImage}
          />
        </div>
      </header>

      {/* Restaurant Section */}
      <section id="restaurant-section" style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>Featured Restaurants</h2>
            <span style={styles.seeAll}>
              {loading
                ? 'Loading restaurants...'
                : `Showing ${filteredRestaurants.length} of ${restaurants.length} kitchen(s)`}
            </span>
          </div>
          <Link to="/reviews" style={styles.reviewsLink}>
            <Star size={14} fill="#CCFF00" color="#CCFF00" /> Read &amp; Write Reviews
          </Link>
        </div>

        {cuisineFilters.length > 2 && (
          <div style={styles.filterRow}>
            {cuisineFilters.map((cat) => {
              const active = selectedCuisine === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCuisine(cat)}
                  style={{
                    ...styles.filterChip,
                    backgroundColor: active ? 'var(--primary)' : 'var(--bg-card)',
                    color: active ? '#0A0C10' : 'var(--text-muted)',
                    borderColor: active ? 'var(--primary)' : 'var(--border-color)',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        <div style={styles.grid}>
          {loading ? (
            <div style={styles.emptyBox}>Fetching restaurants from MySQL...</div>
          ) : filteredRestaurants.length > 0 ? (
            filteredRestaurants.map((res) => (
              <div
                key={res.id}
                className="fe-restaurant-card"
                style={styles.card}
                onClick={() => goToMenu(res)}
              >
                <div style={styles.cardImageWrapper}>
                  <img
                    src={res.image}
                    alt={res.name}
                    loading="lazy"
                    style={styles.cardImage}
                  />
                  <span style={styles.badge}>{res.badge}</span>
                </div>
                <div style={styles.cardBody}>
                  <div style={styles.cardTopRow}>
                    <h3 style={styles.resName}>{res.name}</h3>
                    <Link
                      to={`/reviews?restaurant_id=${res.id}`}
                      onClick={(e) => e.stopPropagation()}
                      style={styles.ratingBox}
                      title="View reviews for this restaurant"
                    >
                      <Star size={13} fill="#CCFF00" color="#CCFF00" />
                      <span style={styles.ratingText}>{res.rating}</span>
                      <span style={styles.reviewCountText}>({res.reviewCount})</span>
                    </Link>
                  </div>
                  <p style={styles.cuisineText}>
                    {res.cuisine}
                    {res.area ? ` · ${res.area}` : ''}
                  </p>
                  <div style={styles.cardFooter}>
                    <div style={styles.timeInfo}>
                      <Clock size={14} color="#94A3B8" />
                      <span>{res.time}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        goToMenu(res);
                      }}
                      style={styles.orderBtn}
                    >
                      View Menu <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div style={styles.emptyBox}>
              {searchTerm || selectedCuisine !== 'All'
                ? 'No restaurants matched your current filter.'
                : 'No restaurants found in the database yet.'}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', paddingBottom: '64px' },
  errorBanner: { backgroundColor: 'rgba(248, 113, 113, 0.1)', border: '1px solid rgba(248, 113, 113, 0.45)', color: '#FCA5A5', padding: '12px 16px', borderRadius: '10px', fontSize: '13px', marginBottom: '20px' },
  hero: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '44px 32px 32px', maxWidth: '1280px', margin: '0 auto', gap: '40px', flexWrap: 'wrap' },
  heroContent: { flex: 1, minWidth: '300px' },
  eyebrow: { fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.14em', color: 'var(--primary)', marginBottom: '12px' },
  heroTitle: { fontSize: 'clamp(34px, 4.4vw, 50px)', fontWeight: '800', lineHeight: '1.08', margin: '0 0 18px 0', letterSpacing: '-0.025em' },
  heroSubtitle: { color: 'var(--text-muted)', fontSize: '15px', marginBottom: '26px', lineHeight: '1.6', maxWidth: '480px' },
  searchBarContainer: { display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '5px', maxWidth: '520px' },
  searchInput: { flex: 1, background: 'transparent', border: 'none', padding: '11px 12px', color: 'var(--text-main)', fontSize: '14px', outline: 'none', minWidth: 0 },
  searchBtn: { backgroundColor: 'var(--primary)', color: '#0A0C10', border: 'none', padding: '11px 22px', borderRadius: '8px', fontWeight: '800', fontSize: '13px', cursor: 'pointer' },
  heroImageContainer: { flex: 1, display: 'flex', justifyContent: 'flex-end', minWidth: '280px' },
  heroImage: { width: '100%', maxWidth: '540px', aspectRatio: '16 / 10', borderRadius: '16px', objectFit: 'cover', boxShadow: '0 24px 48px rgba(0,0,0,0.55)', border: '1px solid var(--border-color)' },
  section: { maxWidth: '1280px', margin: '20px auto 0 auto', padding: '0 32px' },
  sectionHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' },
  sectionTitle: { fontSize: '24px', fontWeight: '800', margin: '0 0 4px 0', letterSpacing: '-0.015em' },
  seeAll: { color: 'var(--text-muted)', fontSize: '13px', fontWeight: '500' },
  reviewsLink: { display: 'inline-flex', alignItems: 'center', gap: '7px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-strong)', color: 'var(--text-main)', textDecoration: 'none', fontSize: '13px', fontWeight: '700', padding: '8px 14px', borderRadius: '10px' },
  filterRow: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '22px' },
  filterChip: { padding: '7px 14px', borderRadius: '999px', border: '1px solid', fontSize: '12px', fontWeight: '700', cursor: 'pointer', transition: 'all 0.15s ease' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))', gap: '22px' },
  emptyBox: { gridColumn: '1 / -1', textAlign: 'center', padding: '44px', color: 'var(--text-muted)', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '14px' },
  card: { backgroundColor: 'var(--bg-card)', borderRadius: '14px', overflow: 'hidden', border: '1px solid var(--border-color)', cursor: 'pointer', display: 'flex', flexDirection: 'column' },
  cardImageWrapper: { position: 'relative', height: '180px', backgroundColor: '#12151C', overflow: 'hidden' },
  cardImage: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  badge: { position: 'absolute', top: '12px', left: '12px', backgroundColor: 'rgba(10, 12, 16, 0.82)', color: 'var(--primary)', padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: '700', border: '1px solid rgba(204, 255, 0, 0.45)', backdropFilter: 'blur(6px)' },
  cardBody: { padding: '16px 18px 18px', display: 'flex', flexDirection: 'column', flex: 1 },
  cardTopRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' },
  resName: { fontSize: '16px', fontWeight: '700', margin: 0, lineHeight: '1.3' },
  ratingBox: { display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', padding: '3px 8px', borderRadius: '999px', textDecoration: 'none', flexShrink: 0 },
  ratingText: { fontSize: '12px', fontWeight: '700', color: '#FFFFFF' },
  reviewCountText: { fontSize: '11px', color: 'var(--text-muted)' },
  cuisineText: { fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 14px 0', flex: 1 },
  cardFooter: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '12px' },
  timeInfo: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' },
  orderBtn: { background: 'transparent', color: 'var(--primary)', border: 'none', fontSize: '13px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: 0 },
};
