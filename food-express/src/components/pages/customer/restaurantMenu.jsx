import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Star, Clock, MapPin, Plus, Minus, ShoppingBag, Flame } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import { useCart } from '../../../context/cartStore';
import { getRestaurantImage, resolveImageUrl } from '../../../utils/restaurantImage';
import '../../../index.css';

const CATEGORY_ORDER = ['All', 'Starters', 'Mains', 'Sides', 'Drinks', 'Desserts', 'Pizza', 'Burgers', 'Deals'];

function normalizeRestaurantInfo(raw, fallbackId) {
  if (!raw) {
    return {
      id: fallbackId || 1,
      name: 'Restaurant Menu',
      cuisine: 'Menu Items',
      rating: 'N/A',
      reviews: 0,
      deliveryTime: '25-35 mins',
      area: '—',
      banner: getRestaurantImage(null, fallbackId),
    };
  }

  const rawRating = Number(raw.avg_rating ?? raw.rating ?? 0);
  const mins = Number(raw.delivery_time_mins);
  const formattedTime =
    raw.delivery_time ||
    raw.time ||
    (Number.isFinite(mins) && mins > 0 ? `${Math.max(10, mins - 5)}-${mins + 5} mins` : '25-35 mins');

  return {
    id: raw.restaurant_id ?? raw.id ?? fallbackId ?? 1,
    name: raw.name ?? raw.title ?? 'Restaurant Menu',
    cuisine: raw.cuisine ?? raw.category ?? 'Restaurant',
    rating: Number.isFinite(rawRating) && rawRating > 0 ? rawRating.toFixed(1) : 'N/A',
    reviews: Number(raw.review_count ?? raw.reviews ?? 0),
    deliveryTime: formattedTime,
    area: raw.area_name ?? raw.area ?? raw.city ?? '—',
    banner: getRestaurantImage(raw, fallbackId),
  };
}

function normalizeMenuItem(raw, idx) {
  const isAvailable =
    raw.is_available === undefined
      ? raw.available === undefined
        ? true
        : Boolean(raw.available)
      : Boolean(Number(raw.is_available));

  const tagsRaw = typeof raw.dietary_tags === 'string' ? raw.dietary_tags : '';
  const tags = tagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const prepMins = Number(raw.prep_time_mins);
  const resolvedImage = resolveImageUrl(raw.image_url ?? raw.image);

  return {
    id: raw.item_id ?? raw.id ?? idx + 1,
    name: raw.name ?? raw.title ?? `Dish #${idx + 1}`,
    category: raw.category ?? 'Mains',
    price: Number(raw.price ?? 0) || 0,
    available: isAvailable,
    description: raw.description ?? '',
    prepTime: Number.isFinite(prepMins) && prepMins > 0 ? `${prepMins} min` : '20 min',
    tags,
    image: resolvedImage || '/assets/images/foodexpress-poster.jpg',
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
  const { cart, addToCart: addItemToCart, removeFromCart, totalItems, totalPrice } = useCart();

  useEffect(() => {
    let active = true;

    async function loadRestaurantAndMenu() {
      setLoading(true);
      setErrorMsg('');
      setSelectedCategory('All');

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

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(menuItems.map((item) => String(item.category || 'Mains').trim()).filter(Boolean))
    );
    unique.sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a);
      const ib = CATEGORY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    return ['All', ...unique];
  }, [menuItems]);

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
    addItemToCart(item, restaurant);
  };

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
              <Link
                to={`/reviews?restaurant_id=${restaurant.id}`}
                style={styles.metaBadgeLink}
              >
                <Star size={14} fill="#CCFF00" color="#CCFF00" /> {restaurant.rating} (
                {restaurant.reviews} reviews)
              </Link>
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
                  color: selectedCategory === cat ? '#0A0C10' : 'var(--text-muted)',
                  borderColor:
                    selectedCategory === cat ? 'var(--primary)' : 'var(--border-color)',
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          <span style={styles.statusNote}>
            {loading ? 'Loading menu...' : `${filteredItems.length} dish(es)`}
          </span>
        </div>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        {loading ? (
          <div style={styles.emptyBox}>Fetching menu items from MySQL...</div>
        ) : filteredItems.length === 0 ? (
          <div style={styles.emptyBox}>
            No menu items found for this category yet.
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
                  <img
                    src={item.image}
                    alt={item.name}
                    loading="lazy"
                    style={styles.itemImage}
                  />
                  <div style={styles.itemBody}>
                    <div>
                      <div style={styles.itemTopRow}>
                        <h3 style={styles.itemName}>{item.name}</h3>
                        {item.popular && (
                          <span style={styles.popularBadge}>
                            <Flame size={11} /> Popular
                          </span>
                        )}
                      </div>
                      {item.description && <p style={styles.itemDesc}>{item.description}</p>}

                      <div style={styles.tagRow}>
                        <span style={styles.metaChip}>
                          <Clock size={11} /> {item.prepTime}
                        </span>
                        <span style={styles.catChip}>{item.category}</span>
                        {item.tags.slice(0, 2).map((tag) => (
                          <span key={tag} style={styles.dietTag}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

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
            <ShoppingBag size={18} color="#0A0C10" />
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
  banner: { height: '270px', backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative' },
  bannerOverlay: { position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(10,12,16,0.52) 0%, rgba(10,12,16,0.96) 100%)', padding: '24px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' },
  backBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-main)', textDecoration: 'none', fontSize: '13px', fontWeight: '600', backgroundColor: 'rgba(10,12,16,0.68)', padding: '8px 14px', borderRadius: '999px', width: 'fit-content', border: '1px solid var(--border-strong)' },
  resHeaderInfo: { maxWidth: '1240px', width: '100%', margin: '0 auto' },
  resTitle: { fontSize: '34px', fontWeight: '800', margin: '0 0 6px 0', letterSpacing: '-0.02em' },
  resCuisine: { color: '#CBD5E1', fontSize: '14px', margin: '0 0 12px 0' },
  metaRow: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  metaBadge: { display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', padding: '6px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '600' },
  metaBadgeLink: { display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--bg-card)', border: '1px solid rgba(204, 255, 0, 0.35)', color: '#FFFFFF', textDecoration: 'none', padding: '6px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '700' },
  contentWrapper: { maxWidth: '1240px', margin: '28px auto 0 auto', padding: '0 36px' },
  topBarRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '22px' },
  categoryBar: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  categoryBtn: { padding: '8px 16px', borderRadius: '999px', border: '1px solid', fontSize: '13px', fontWeight: '700', cursor: 'pointer', transition: 'all 0.15s ease' },
  statusNote: { fontSize: '13px', color: 'var(--text-muted)' },
  errorBanner: { backgroundColor: 'rgba(248, 113, 113, 0.1)', border: '1px solid rgba(248, 113, 113, 0.45)', color: '#FCA5A5', padding: '12px 16px', borderRadius: '10px', fontSize: '13px', marginBottom: '20px' },
  emptyBox: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '36px', textAlign: 'center', color: 'var(--text-muted)' },
  menuGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '18px' },
  menuCard: { display: 'flex', gap: '14px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '14px' },
  itemImage: { width: '112px', height: '112px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0, backgroundColor: '#12151C' },
  itemBody: { flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minWidth: 0 },
  itemTopRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' },
  itemName: { fontSize: '15px', fontWeight: '700', margin: 0, lineHeight: '1.3' },
  popularBadge: { display: 'inline-flex', alignItems: 'center', gap: '3px', backgroundColor: 'rgba(204, 255, 0, 0.12)', color: 'var(--primary)', padding: '2px 7px', borderRadius: '999px', fontSize: '10px', fontWeight: '700', flexShrink: 0 },
  itemDesc: { fontSize: '12px', color: 'var(--text-muted)', margin: '5px 0 8px 0', lineHeight: '1.45' },
  tagRow: { display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '10px' },
  metaChip: { display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '10px', color: '#CBD5E1', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', padding: '2px 7px', borderRadius: '6px' },
  catChip: { fontSize: '10px', color: 'var(--text-muted)', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', padding: '2px 7px', borderRadius: '6px' },
  dietTag: { fontSize: '10px', fontWeight: '700', color: 'var(--primary)', backgroundColor: 'rgba(204, 255, 0, 0.08)', border: '1px solid rgba(204, 255, 0, 0.25)', padding: '2px 7px', borderRadius: '6px' },
  itemFooter: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' },
  priceText: { fontSize: '15px', fontWeight: '800', color: 'var(--primary)' },
  outOfStockText: { fontSize: '11px', color: '#F87171', fontWeight: '600' },
  addBtn: { display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'var(--primary)', color: '#0A0C10', border: 'none', padding: '7px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' },
  disabledBtn: { backgroundColor: 'var(--bg-dark)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', padding: '7px 12px', borderRadius: '8px', fontSize: '12px', cursor: 'not-allowed' },
  qtyControl: { display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '4px 8px' },
  qtyBtn: { backgroundColor: 'var(--primary)', color: '#0A0C10', border: 'none', borderRadius: '6px', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' },
  qtyValue: { fontSize: '13px', fontWeight: '700' },
  floatingBar: { position: 'fixed', bottom: '20px', left: '50%', transform: 'translateX(-50%)', backgroundColor: 'var(--primary)', color: '#0A0C10', padding: '12px 22px', borderRadius: '999px', display: 'flex', alignItems: 'center', gap: '20px', boxShadow: '0 14px 30px rgba(0,0,0,0.65)', zIndex: 90 },
  floatingInfo: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' },
  checkoutLink: { backgroundColor: '#0A0C10', color: 'var(--primary)', textDecoration: 'none', padding: '8px 14px', borderRadius: '999px', fontSize: '13px', fontWeight: '700' },
};
