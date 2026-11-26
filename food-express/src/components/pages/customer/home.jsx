import React, { useEffect, useState } from 'react';
import { Search, Star, Clock, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

function normalizeRestaurant(item, idx) {
  const rawRating = Number(item.avg_rating ?? item.rating ?? 0);
  const isOpen = item.is_open === undefined ? true : Boolean(Number(item.is_open));
  const id = item.restaurant_id ?? item.id ?? idx + 1;

  return {
    id,
    name: item.name ?? item.title ?? `Restaurant #${id}`,
    cuisine: item.cuisine ?? item.area_name ?? item.city ?? 'Restaurant',
    rating: Number.isFinite(rawRating) && rawRating > 0 ? rawRating.toFixed(1) : 'N/A',
    time: item.delivery_time ?? item.time ?? '25-35 mins',
    image:
      item.image_url ??
      item.image ??
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80',
    badge: item.badge ?? (isOpen ? 'Open Now' : 'Closed'),
  };
}

export default function Home() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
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

  const filteredRestaurants = restaurants.filter(
    (r) =>
      r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.cuisine.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
          <h1 style={styles.heroTitle}>
            CRAVE YOUR <br />
            <span style={{ color: 'var(--primary)' }}>CRAVINGS</span> INSTANTLY!
          </h1>
          <p style={styles.heroSubtitle}>
            Delicious meals delivered fast to your doorstep. Order fresh, flavor-packed dishes today!
          </p>
          <form onSubmit={handleSearchSubmit} style={styles.searchBarContainer}>
            <Search size={20} color="#9CA3AF" style={{ marginLeft: '16px' }} />
            <input
              type="text"
              placeholder="Search for restaurants, cuisines, or dishes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={styles.searchInput}
            />
            <button type="submit" style={styles.searchBtn}>Search</button>
          </form>
        </div>
        <div style={styles.heroImageContainer}>
          <img
            src="https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=700&q=80"
            alt="Delicious Food Spread"
            style={styles.heroImage}
          />
        </div>
      </header>

      {/* Restaurant Section */}
      <section id="restaurant-section" style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>Featured Restaurants</h2>
          <span style={styles.seeAll}>
            {loading ? 'Loading restaurants...' : `Showing ${filteredRestaurants.length} result(s)`}
          </span>
        </div>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        <div style={styles.grid}>
          {loading ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              Fetching restaurants from MySQL...
            </div>
          ) : filteredRestaurants.length > 0 ? (
            filteredRestaurants.map((res) => (
              <div
                key={res.id}
                style={styles.card}
                onClick={() => goToMenu(res)}
              >
                <div style={styles.cardImageWrapper}>
                  <img src={res.image} alt={res.name} style={styles.cardImage} />
                  <span style={styles.badge}>{res.badge}</span>
                </div>
                <div style={styles.cardBody}>
                  <div style={styles.cardTopRow}>
                    <h3 style={styles.resName}>{res.name}</h3>
                    <div style={styles.ratingBox}>
                      <Star size={14} fill="#FFC107" color="#FFC107" />
                      <span style={styles.ratingText}>{res.rating}</span>
                    </div>
                  </div>
                  <p style={styles.cuisineText}>{res.cuisine}</p>
                  <div style={styles.cardFooter}>
                    <div style={styles.timeInfo}>
                      <Clock size={14} color="#9CA3AF" />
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
                      Order Now <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              {searchTerm
                ? `No restaurants found matching "${searchTerm}".`
                : 'No restaurants found in the database yet.'}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', paddingBottom: '60px' },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  hero: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '50px 40px', maxWidth: '1200px', margin: '0 auto', gap: '40px', flexWrap: 'wrap' },
  heroContent: { flex: 1, minWidth: '300px' },
  heroTitle: { fontSize: '48px', fontWeight: '800', lineHeight: '1.1', margin: '0 0 20px 0', letterSpacing: '-1px' },
  heroSubtitle: { color: 'var(--text-muted)', fontSize: '16px', marginBottom: '30px', lineHeight: '1.5', maxWidth: '500px' },
  searchBarContainer: { display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '40px', padding: '6px', maxWidth: '550px' },
  searchInput: { flex: 1, background: 'transparent', border: 'none', padding: '12px 16px', color: 'var(--text-main)', fontSize: '14px', outline: 'none' },
  searchBtn: { backgroundColor: 'var(--primary)', color: '#000000', border: 'none', padding: '12px 24px', borderRadius: '30px', fontWeight: '600', cursor: 'pointer' },
  heroImageContainer: { flex: 1, display: 'flex', justifyContent: 'flex-end', minWidth: '280px' },
  heroImage: { width: '100%', maxWidth: '500px', borderRadius: '20px', objectFit: 'cover', boxShadow: '0 20px 40px rgba(0,0,0,0.6)', border: '1px solid var(--border-color)' },
  section: { maxWidth: '1200px', margin: '24px auto 0 auto', padding: '0 40px' },
  sectionHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '10px' },
  sectionTitle: { fontSize: '24px', fontWeight: '700', margin: 0 },
  seeAll: { color: 'var(--text-muted)', fontSize: '14px', fontWeight: '500' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '24px' },
  card: { backgroundColor: 'var(--bg-card)', borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--border-color)', cursor: 'pointer', transition: 'transform 0.2s, border-color 0.2s' },
  cardImageWrapper: { position: 'relative', height: '180px' },
  cardImage: { width: '100%', height: '100%', objectFit: 'cover' },
  badge: { position: 'absolute', top: '12px', left: '12px', backgroundColor: 'rgba(0,0,0,0.7)', color: 'var(--primary)', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '600', border: '1px solid var(--primary)' },
  cardBody: { padding: '20px' },
  cardTopRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' },
  resName: { fontSize: '16px', fontWeight: '700', margin: 0 },
  ratingBox: { display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: 'rgba(255,193,7,0.1)', padding: '2px 8px', borderRadius: '10px' },
  ratingText: { fontSize: '12px', fontWeight: '600', color: '#FFC107' },
  cuisineText: { fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 16px 0' },
  cardFooter: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '12px' },
  timeInfo: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' },
  orderBtn: { background: 'transparent', color: 'var(--primary)', border: 'none', fontSize: '13px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' },
};