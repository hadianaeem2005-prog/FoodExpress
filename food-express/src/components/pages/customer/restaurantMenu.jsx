import React, { useEffect, useState } from 'react';
import { ArrowLeft, Star, Clock, MapPin, Plus, Minus, ShoppingBag, Flame } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

function normalizeRestaurantInfo(raw, fallbackId) {
  if (!raw) {
    return {
      id: fallbackId || 1,
      name: 'Restaurant Menu',
      cuisine: 'Menu Items',
      rating: 'N/A',
      reviews: '0',
      deliveryTime: '25-35 mins',
      area: '—',
      banner:
        'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1200&q=80',
    };
  }

  const rawRating = Number(raw.avg_rating ?? raw.rating ?? 0);
  return {
    id: raw.restaurant_id ?? raw.id ?? fallbackId ?? 1,
    name: raw.name ?? raw.title ?? 'Restaurant Menu',
    cuisine: raw.cuisine ?? raw.category ?? 'Restaurant',
    rating: Number.isFinite(rawRating) && rawRating > 0 ? rawRating.toFixed(1) : 'N/A',
    reviews: raw.review_count ?? raw.reviews ?? '0',
    deliveryTime: raw.delivery_time ?? raw.time ?? '25-35 mins',
    area: raw.area_name ?? raw.area ?? raw.city ?? '—',
    banner:
      raw.banner ??
      raw.image_url ??
      raw.image ??
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1200&q=80',
  };
}

function normalizeMenuItem(raw, idx) {
  const isAvailable =
    raw.is_available === undefined
      ? raw.available === undefined
        ? true
        : Boolean(raw.available)
      : Boolean(Number(raw.is_available));

  return {
    id: raw.item_id ?? raw.id ?? idx + 1,
    name: raw.name ?? raw.title ?? `Dish #${idx + 1}`,
    category: raw.category ?? 'General',
    price: Number(raw.price ?? 0) || 0,
    available: isAvailable,
    description: raw.description ?? '',
    image:
      raw.image_url ??
      raw.image ??
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=500&q=80',
    popular: Boolean(Number(raw.popular ?? raw.is_popular ?? 0)),
  };
}

export default function RestaurantMenu() {
  const { restaurantId: paramId } = useParams();
  const location = useLocation();
  const stateRestaurant = location.state?.restaurant || null;
  const activeRestaurantId =
    paramId || stateRestaurant?.restaurant_id || stateRestaurant?.id || 1;

  const [restaurant, setRestaurant] = useState(() =>
    normalizeRestaurantInfo(stateRestaurant, activeRestaurantId)
  );
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [cart, setCart] = useState([]);

  useEffect(() => {
    let active = true;

    async function loadRestaurantAndMenu() {
      setLoading(true);
      setErrorMsg('');

      try {
        const [menuData, restaurantsData] = await Promise.all([
          apiFetch(`/menu.php?restaurant_id=${encodeURIComponent(activeRestaurantId)}`),
          apiFetch('/restaurants.php').catch(() => null),
        ]);

        if (!active) return;

        const restList = Array.isArray(restaurantsData)
          ? restaurantsData
          : restaurantsData?.restaurants || [];
        const matchedRest =
          restList.find(
            (r) => String(r.restaurant_id ?? r.id) === String(activeRestaurantId)
          ) ||
          stateRestaurant ||
          restList[0] ||
          null;

        if (matchedRest) {
          setRestaurant(normalizeRestaurantInfo(matchedRest, activeRestaurantId));
        }

        const list = Array.isArray(menuData)
          ? menuData
          : menuData?.items || menuData?.menu || [];
        setMenuItems(list.map(normalizeMenuItem));
      } catch (err) {
        if (active) {
          setMenuItems([]);
          setErrorMsg(`Failed to load menu from database: ${err.message}`);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadRestaurantAndMenu();
    return () => {
      active = false;
    };
  }, [activeRestaurantId, stateRestaurant]);

  const categories = ['All', 'Pizza', 'Burgers', 'Sides', 'Deals', 'Drinks'];

  const filteredItems =
    selectedCategory === 'All'
      ? menuItems
      : menuItems.filter(
          (item) => String(item.category).toLowerCase() === selectedCategory.toLowerCase()
        );

  const getItemQty = (id) => {
    const found = cart.find((item) => item.id === id);
    return found ? found.qty : 0;
  };

  const addToCart = (item) => {
    if (!item.available) return;
    const existing = cart.find((c) => c.id === item.id);
    if (existing) {
      setCart(cart.map((c) => (c.id === item.id ? { ...c, qty: c.qty + 1 } : c)));
    } else {
      setCart([...cart, { id: item.id, name: item.name, price: item.price, qty: 1 }]);
    }
  };

  const removeFromCart = (id) => {
    const existing = cart.find((c) => c.id === id);
    if (!existing) return;
    if (existing.qty === 1) {
      setCart(cart.filter((c) => c.id !== id));
    } else {
      setCart(cart.map((c) => (c.id === id ? { ...c, qty: c.qty - 1 } : c)));
    }
  };

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <div style={styles.container}>
      {/* Restaurant Hero Banner */}
      <div style={{ ...styles.banner, backgroundImage: `url(${restaurant.banner})` }}>
        <div style={styles.bannerOverlay}>
          <Link to="/" style={styles.backBtn}>
            <ArrowLeft size={16} /> Back to Restaurants
          </Link>

          <div style={styles.resHeaderInfo}>
            <h1 style={styles.resTitle}>{restaurant.name}</h1>
            <p style={styles.resCuisine}>{restaurant.cuisine}</p>
            <div style={styles.metaRow}>
              <span style={styles.metaBadge}>
                <Star size={14} fill="#FFC107" color="#FFC107" /> {restaurant.rating} (
                {restaurant.reviews})
              </span>
              <span style={styles.metaBadge}>
                <Clock size={14} color="#CCFF00" /> {restaurant.deliveryTime}
              </span>
              <span style={styles.metaBadge}>
                <MapPin size={14} color="#CCFF00" /> {restaurant.area}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter Tabs & Menu Items */}
      <div style={styles.contentWrapper}>
        <div style={styles.topBarRow}>
          <div style={styles.categoryBar}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  ...styles.categoryBtn,
                  backgroundColor:
                    selectedCategory === cat ? 'var(--primary)' : 'var(--bg-card)',
                  color: selectedCategory === cat ? '#000000' : 'var(--text-muted)',
                  borderColor:
                    selectedCategory === cat ? 'var(--primary)' : 'var(--border-color)',
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          <span style={styles.statusNote}>
            {loading ? 'Loading menu...' : `${filteredItems.length} dish(es) in database`}
          </span>
        </div>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        {loading ? (
          <div style={styles.emptyBox}>Fetching menu items from MySQL...</div>
        ) : filteredItems.length === 0 ? (
          <div style={styles.emptyBox}>
            No menu items found for this restaurant in the database yet. Add items in{' '}
            <Link to="/owner/menu" style={{ color: 'var(--primary)' }}>
              Manage Menu
            </Link>
            .
          </div>
        ) : (
          <div style={styles.menuGrid}>
            {filteredItems.map((item) => {
              const qty = getItemQty(item.id);
              return (
                <div
                  key={item.id}
                  style={{
                    ...styles.menuCard,
                    opacity: item.available ? 1 : 0.65,
                  }}
                >
                  <img src={item.image} alt={item.name} style={styles.itemImage} />
                  <div style={styles.itemBody}>
                    <div style={styles.itemTopRow}>
                      <h3 style={styles.itemName}>{item.name}</h3>
                      {item.popular && (
                        <span style={styles.popularBadge}>
                          <Flame size={12} /> Popular
                        </span>
                      )}
                    </div>
                    {item.description && <p style={styles.itemDesc}>{item.description}</p>}
                    <div style={styles.itemFooter}>
                      <div>
                        <div style={styles.priceText}>Rs. {item.price.toLocaleString()}</div>
                        {!item.available && (
                          <div style={styles.outOfStockText}>Out of Stock</div>
                        )}
                      </div>

                      {!item.available ? (
                        <button type="button" disabled style={styles.disabledBtn}>
                          Unavailable
                        </button>
                      ) : qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => addToCart(item)}
                          style={styles.addBtn}
                        >
                          <Plus size={15} /> Add
                        </button>
                      ) : (
                        <div style={styles.qtyControl}>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            style={styles.qtyBtn}
                          >
                            <Minus size={14} />
                          </button>
                          <span style={styles.qtyValue}>{qty}</span>
                          <button
                            type="button"
                            onClick={() => addToCart(item)}
                            style={styles.qtyBtn}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Checkout Bar */}
      {totalItems > 0 && (
        <div style={styles.floatingBar}>
          <div style={styles.floatingInfo}>
            <ShoppingBag size={18} color="#000000" />
            <span>
              <strong>{totalItems}</strong> item(s) •{' '}
              <strong>Rs. {totalPrice.toLocaleString()}</strong>
            </span>
          </div>
          <Link to="/checkout" state={{ cart, restaurant }} style={styles.checkoutLink}>
            Proceed to Checkout →
          </Link>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', paddingBottom: '100px' },
  banner: { height: '280px', backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative' },
  bannerOverlay: { position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(15,16,18,0.55) 0%, rgba(15,16,18,0.95) 100%)', padding: '24px 40px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' },
  backBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-main)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', backgroundColor: 'rgba(0,0,0,0.55)', padding: '8px 14px', borderRadius: '20px', width: 'fit-content', border: '1px solid var(--border-color)' },
  resHeaderInfo: { maxWidth: '1200px', width: '100%', margin: '0 auto' },
  resTitle: { fontSize: '34px', fontWeight: '800', margin: '0 0 6px 0' },
  resCuisine: { color: 'var(--text-muted)', fontSize: '14px', margin: '0 0 12px 0' },
  metaRow: { display: 'flex', gap: '12px', flexWrap: 'wrap' },
  metaBadge: { display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', padding: '6px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600' },
  contentWrapper: { maxWidth: '1200px', margin: '28px auto 0 auto', padding: '0 40px' },
  topBarRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' },
  categoryBar: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  categoryBtn: { padding: '8px 18px', borderRadius: '20px', border: '1px solid', fontSize: '13px', fontWeight: '700', cursor: 'pointer', transition: 'all 0.2s ease' },
  statusNote: { fontSize: '13px', color: 'var(--text-muted)' },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  emptyBox: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '36px', textAlign: 'center', color: 'var(--text-muted)' },
  menuGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' },
  menuCard: { display: 'flex', gap: '14px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '14px' },
  itemImage: { width: '104px', height: '104px', borderRadius: '12px', objectFit: 'cover', flexShrink: 0 },
  itemBody: { flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' },
  itemTopRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' },
  itemName: { fontSize: '15px', fontWeight: '700', margin: 0 },
  popularBadge: { display: 'inline-flex', alignItems: 'center', gap: '3px', backgroundColor: 'rgba(204, 255, 0, 0.14)', color: 'var(--primary)', padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: '700', flexShrink: 0 },
  itemDesc: { fontSize: '12px', color: 'var(--text-muted)', margin: '6px 0 12px 0', lineHeight: '1.4' },
  itemFooter: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  priceText: { fontSize: '15px', fontWeight: '800', color: 'var(--primary)' },
  outOfStockText: { fontSize: '11px', color: '#FF6B6B', fontWeight: '600' },
  addBtn: { display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'var(--primary)', color: '#000000', border: 'none', padding: '7px 14px', borderRadius: '10px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },
  disabledBtn: { backgroundColor: 'var(--bg-dark)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', padding: '7px 12px', borderRadius: '10px', fontSize: '12px', cursor: 'not-allowed' },
  qtyControl: { display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '4px 8px' },
  qtyBtn: { backgroundColor: 'var(--primary)', color: '#000000', border: 'none', borderRadius: '6px', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' },
  qtyValue: { fontSize: '13px', fontWeight: '700' },
  floatingBar: { position: 'fixed', bottom: '20px', left: '50%', transform: 'translateX(-50%)', backgroundColor: 'var(--primary)', color: '#000000', padding: '12px 22px', borderRadius: '30px', display: 'flex', alignItems: 'center', gap: '20px', boxShadow: '0 14px 30px rgba(0,0,0,0.65)', zIndex: 90 },
  floatingInfo: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' },
  checkoutLink: { backgroundColor: '#000000', color: 'var(--primary)', textDecoration: 'none', padding: '8px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: '700' },
};