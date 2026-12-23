import { useCallback, useEffect, useMemo, useState } from 'react';
import { Star, MessageSquarePlus, Utensils, Clock, Send, Store } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import { useAuth } from '../../../context/authStore';
import '../../../index.css';

function StarRow({ rating, size = 14 }) {
  const rounded = Math.round(Number(rating) || 0);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }} aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          size={size}
          fill={value <= rounded ? '#CCFF00' : 'transparent'}
          color={value <= rounded ? '#CCFF00' : '#475569'}
        />
      ))}
    </span>
  );
}

function formatDate(raw) {
  if (!raw) return 'Just now';
  const dt = new Date(String(raw).replace(' ', 'T'));
  if (Number.isNaN(dt.getTime())) return String(raw);
  return dt.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function Reviews() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialResId = searchParams.get('restaurant_id') || '';

  const [selectedRestaurantId, setSelectedRestaurantId] = useState(initialResId);
  const [restaurants, setRestaurants] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({
    total_reviews: 0,
    avg_rating: 0,
    distribution: { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 },
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Form state
  const [formRestaurantId, setFormRestaurantId] = useState(initialResId);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [dishName, setDishName] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadReviews = useCallback(async (resId) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const query = resId ? `?restaurant_id=${encodeURIComponent(resId)}` : '';
      const data = await apiFetch(`/reviews.php${query}`);
      const list = Array.isArray(data?.reviews) ? data.reviews : [];
      const restList = Array.isArray(data?.restaurants) ? data.restaurants : [];

      setReviews(list);
      setRestaurants(restList);
      setSummary(
        data?.summary || {
          total_reviews: list.length,
          avg_rating: 0,
          distribution: { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 },
        }
      );

      setFormRestaurantId((prev) => {
        if (resId) return String(resId);
        if (prev) return prev;
        return restList[0]?.id ? String(restList[0].id) : '';
      });
    } catch (err) {
      setErrorMsg(`Failed to load reviews: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const query = selectedRestaurantId
      ? `?restaurant_id=${encodeURIComponent(selectedRestaurantId)}`
      : '';

    async function fetchInitial() {
      try {
        const data = await apiFetch(`/reviews.php${query}`);
        if (!active) return;
        const list = Array.isArray(data?.reviews) ? data.reviews : [];
        const restList = Array.isArray(data?.restaurants) ? data.restaurants : [];

        setReviews(list);
        setRestaurants(restList);
        setSummary(
          data?.summary || {
            total_reviews: list.length,
            avg_rating: 0,
            distribution: { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 },
          }
        );
        setErrorMsg('');

        setFormRestaurantId((prev) => {
          if (selectedRestaurantId) return String(selectedRestaurantId);
          if (prev) return prev;
          return restList[0]?.id ? String(restList[0].id) : '';
        });
      } catch (err) {
        if (active) {
          setErrorMsg(`Failed to load reviews: ${err.message}`);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchInitial();
    return () => {
      active = false;
    };
  }, [selectedRestaurantId]);

  const handleFilterChange = (nextId) => {
    setSelectedRestaurantId(nextId);
    if (nextId) {
      setSearchParams({ restaurant_id: nextId }, { replace: true });
      setFormRestaurantId(nextId);
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => String(r.id) === String(selectedRestaurantId)) || null,
    [restaurants, selectedRestaurantId]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!formRestaurantId) {
      setFeedback({ type: 'error', text: 'Please select a restaurant to review.' });
      return;
    }
    if (comment.trim().length < 3) {
      setFeedback({ type: 'error', text: 'Please write at least 3 characters for your review.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/reviews.php', {
        method: 'POST',
        body: JSON.stringify({
          restaurant_id: Number(formRestaurantId),
          rating: Number(rating),
          dish_name: dishName.trim(),
          comment: comment.trim(),
        }),
      });

      setFeedback({
        type: 'success',
        text: res?.message || 'Review published successfully!',
      });
      setDishName('');
      setComment('');
      setRating(5);
      await loadReviews(selectedRestaurantId);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Could not submit your review. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const totalForBars = Math.max(1, Number(summary.total_reviews) || 0);
  const displayRating =
    summary.total_reviews > 0 ? Number(summary.avg_rating).toFixed(1) : '—';

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        {/* Page Header */}
        <header style={styles.header}>
          <div>
            <div style={styles.eyebrow}>Community Feedback</div>
            <h1 style={styles.title}>
              Restaurant <span style={{ color: 'var(--primary)' }}>Reviews</span>
            </h1>
            <p style={styles.subtitle}>
              Verified ratings and dish notes from FoodExpress diners across Lahore.
            </p>
          </div>

          <div style={styles.filterBox}>
            <Store size={16} color="#94A3B8" />
            <select
              aria-label="Filter reviews by restaurant"
              value={selectedRestaurantId}
              onChange={(e) => handleFilterChange(e.target.value)}
              style={styles.filterSelect}
            >
              <option value="">All Restaurants ({restaurants.length})</option>
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {Number(r.avg_rating).toFixed(1)}★ ({r.review_count})
                </option>
              ))}
            </select>
          </div>
        </header>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        <div style={styles.layout}>
          {/* LEFT COLUMN: Summary + Submit Review Form */}
          <aside style={styles.sideColumn}>
            {/* Rating Breakdown Card */}
            <div style={styles.card}>
              <div style={styles.summaryTop}>
                <div>
                  <div style={styles.bigScore}>{displayRating}</div>
                  <StarRow rating={summary.avg_rating} size={16} />
                  <div style={styles.totalLabel}>
                    {summary.total_reviews} review{summary.total_reviews === 1 ? '' : 's'}
                    {selectedRestaurant ? ` for ${selectedRestaurant.name}` : ' overall'}
                  </div>
                </div>
                {selectedRestaurant && (
                  <Link
                    to={`/menu/${selectedRestaurant.id}`}
                    style={styles.menuShortcut}
                  >
                    View Menu →
                  </Link>
                )}
              </div>

              <div style={styles.bars}>
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = Number(summary.distribution?.[String(star)] || 0);
                  const pct = Math.round((count / totalForBars) * 100);
                  return (
                    <div key={star} style={styles.barRow}>
                      <span style={styles.barLabel}>{star}★</span>
                      <div style={styles.barTrack}>
                        <div style={{ ...styles.barFill, width: `${pct}%` }} />
                      </div>
                      <span style={styles.barCount}>{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Submit Review Form */}
            <div style={styles.card}>
              <div style={styles.formHeader}>
                <MessageSquarePlus size={18} color="#CCFF00" />
                <h2 style={styles.cardTitle}>Write a Review</h2>
              </div>
              <p style={styles.formSub}>
                Posting as <strong>{user?.full_name || 'Member'}</strong>
              </p>

              {feedback && (
                <div
                  role="alert"
                  style={{
                    ...styles.banner,
                    ...(feedback.type === 'error'
                      ? styles.errorBanner
                      : styles.successBanner),
                  }}
                >
                  {feedback.text}
                </div>
              )}

              <form onSubmit={handleSubmit} style={styles.form}>
                <div style={styles.field}>
                  <label htmlFor="review-restaurant" style={styles.label}>
                    Restaurant
                  </label>
                  <select
                    id="review-restaurant"
                    required
                    value={formRestaurantId}
                    onChange={(e) => setFormRestaurantId(e.target.value)}
                    style={styles.input}
                  >
                    <option value="">Select a restaurant...</option>
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.area_name})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Your Rating ({rating} / 5)</label>
                  <div style={styles.starPicker} role="radiogroup" aria-label="Star rating">
                    {[1, 2, 3, 4, 5].map((value) => {
                      const filled = value <= (hoverRating || rating);
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={rating === value}
                          aria-label={`${value} star${value > 1 ? 's' : ''}`}
                          onClick={() => setRating(value)}
                          onMouseEnter={() => setHoverRating(value)}
                          onMouseLeave={() => setHoverRating(0)}
                          style={styles.starBtn}
                        >
                          <Star
                            size={24}
                            fill={filled ? '#CCFF00' : 'transparent'}
                            color={filled ? '#CCFF00' : '#475569'}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={styles.field}>
                  <label htmlFor="review-dish" style={styles.label}>
                    Dish Name <span style={styles.optional}>(optional)</span>
                  </label>
                  <input
                    id="review-dish"
                    type="text"
                    maxLength={120}
                    placeholder="e.g., Double Smash Burger"
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label htmlFor="review-comment" style={styles.label}>
                    Comment
                  </label>
                  <textarea
                    id="review-comment"
                    required
                    rows={4}
                    maxLength={1000}
                    placeholder="Share how the taste, temperature, packaging, and delivery time were..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    style={{ ...styles.input, resize: 'vertical', lineHeight: '1.5' }}
                  />
                  <span style={styles.charCount}>{comment.length} / 1000</span>
                </div>

                <button type="submit" disabled={submitting} style={styles.submitBtn}>
                  <Send size={15} />
                  {submitting ? 'Publishing...' : 'Publish Review'}
                </button>
              </form>
            </div>
          </aside>

          {/* RIGHT COLUMN: Reviews Feed */}
          <main style={styles.feedColumn}>
            <div style={styles.feedHeader}>
              <h2 style={styles.cardTitle}>
                {selectedRestaurant ? `${selectedRestaurant.name} Reviews` : 'Recent Reviews'}
              </h2>
              <span style={styles.countPill}>
                {loading ? 'Loading...' : `${reviews.length} shown`}
              </span>
            </div>

            {loading ? (
              <div style={styles.emptyCard}>Loading reviews from MySQL...</div>
            ) : reviews.length === 0 ? (
              <div style={styles.emptyCard}>
                No reviews yet for this selection. Be the first to share feedback!
              </div>
            ) : (
              <div style={styles.reviewList}>
                {reviews.map((rev) => (
                  <article key={rev.review_id} style={styles.reviewCard}>
                    <div style={styles.reviewTop}>
                      <div style={styles.reviewerBlock}>
                        <div style={styles.avatar}>
                          {String(rev.reviewer_name || 'C').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={styles.reviewerName}>{rev.reviewer_name}</div>
                          <div style={styles.reviewMeta}>
                            <button
                              type="button"
                              onClick={() => handleFilterChange(String(rev.restaurant_id))}
                              style={styles.resLinkBtn}
                            >
                              {rev.restaurant_name}
                            </button>
                            <span>·</span>
                            <span style={styles.dateSpan}>
                              <Clock size={12} /> {formatDate(rev.created_at)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <StarRow rating={rev.rating} size={14} />
                    </div>

                    {rev.dish_name && (
                      <div style={styles.dishTag}>
                        <Utensils size={12} /> {rev.dish_name}
                      </div>
                    )}

                    <p style={styles.commentText}>{rev.comment}</p>
                  </article>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: 'calc(100vh - 60px)',
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    padding: '32px 24px 80px',
  },
  wrapper: {
    maxWidth: '1220px',
    margin: '0 auto',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: '20px',
    marginBottom: '28px',
    paddingBottom: '20px',
    borderBottom: '1px solid var(--border-color)',
  },
  eyebrow: {
    fontSize: '11px',
    fontWeight: '700',
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: 'var(--primary)',
    marginBottom: '6px',
  },
  title: {
    fontSize: '32px',
    fontWeight: '800',
    margin: '0 0 6px 0',
    letterSpacing: '-0.02em',
  },
  subtitle: {
    fontSize: '14px',
    color: 'var(--text-muted)',
    margin: 0,
  },
  filterBox: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '0 12px',
  },
  filterSelect: {
    backgroundColor: 'transparent',
    color: 'var(--text-main)',
    border: 'none',
    padding: '10px 4px',
    fontSize: '13px',
    fontWeight: '600',
    outline: 'none',
    cursor: 'pointer',
    minWidth: '220px',
  },
  layout: {
    display: 'grid',
    gridTemplateColumns: 'minmax(300px, 380px) 1fr',
    gap: '24px',
    alignItems: 'start',
  },
  sideColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  feedColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  card: {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '16px',
    padding: '22px',
  },
  summaryTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    marginBottom: '18px',
  },
  bigScore: {
    fontSize: '42px',
    fontWeight: '800',
    lineHeight: '1',
    marginBottom: '8px',
    letterSpacing: '-0.03em',
  },
  totalLabel: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    marginTop: '6px',
  },
  menuShortcut: {
    fontSize: '12px',
    fontWeight: '700',
    color: 'var(--primary)',
    textDecoration: 'none',
    padding: '6px 10px',
    borderRadius: '8px',
    border: '1px solid var(--border-strong)',
    whiteSpace: 'nowrap',
  },
  bars: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  barRow: {
    display: 'grid',
    gridTemplateColumns: '28px 1fr 28px',
    alignItems: 'center',
    gap: '10px',
    fontSize: '12px',
  },
  barLabel: {
    color: 'var(--text-muted)',
    fontWeight: '600',
  },
  barTrack: {
    height: '6px',
    backgroundColor: 'var(--bg-dark)',
    borderRadius: '999px',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: 'var(--primary)',
    borderRadius: '999px',
    transition: 'width 0.3s ease',
  },
  barCount: {
    color: 'var(--text-muted)',
    textAlign: 'right',
    fontVariantNumeric: 'tabular-nums',
  },
  formHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '4px',
  },
  cardTitle: {
    fontSize: '17px',
    fontWeight: '700',
    margin: 0,
  },
  formSub: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    margin: '0 0 16px 0',
  },
  banner: {
    padding: '10px 12px',
    borderRadius: '10px',
    fontSize: '13px',
    marginBottom: '14px',
    border: '1px solid',
  },
  errorBanner: {
    backgroundColor: 'rgba(248, 113, 113, 0.1)',
    border: '1px solid rgba(248, 113, 113, 0.45)',
    color: '#FCA5A5',
    padding: '12px 16px',
    borderRadius: '10px',
    fontSize: '13px',
    marginBottom: '16px',
  },
  successBanner: {
    backgroundColor: 'rgba(204, 255, 0, 0.08)',
    borderColor: 'rgba(204, 255, 0, 0.4)',
    color: 'var(--primary)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#CBD5E1',
  },
  optional: {
    color: 'var(--text-muted)',
    fontWeight: '400',
  },
  input: {
    width: '100%',
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '10px 12px',
    fontSize: '13px',
    outline: 'none',
    fontFamily: 'inherit',
  },
  starPicker: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 10px',
    backgroundColor: 'var(--bg-dark)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    width: 'fit-content',
  },
  starBtn: {
    background: 'transparent',
    border: 'none',
    padding: '2px',
    cursor: 'pointer',
    display: 'flex',
  },
  charCount: {
    fontSize: '11px',
    color: 'var(--text-muted)',
    textAlign: 'right',
  },
  submitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    backgroundColor: 'var(--primary)',
    color: '#0A0C10',
    border: 'none',
    borderRadius: '10px',
    padding: '12px',
    fontSize: '14px',
    fontWeight: '800',
    cursor: 'pointer',
    marginTop: '4px',
  },
  feedHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  countPill: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    padding: '4px 12px',
    borderRadius: '999px',
  },
  emptyCard: {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '16px',
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '14px',
  },
  reviewList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  reviewCard: {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '14px',
    padding: '18px 20px',
  },
  reviewTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    marginBottom: '10px',
    flexWrap: 'wrap',
  },
  reviewerBlock: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  avatar: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    backgroundColor: 'var(--bg-dark)',
    border: '1px solid var(--border-strong)',
    color: 'var(--primary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '14px',
    fontWeight: '800',
    flexShrink: 0,
  },
  reviewerName: {
    fontSize: '14px',
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reviewMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '12px',
    color: 'var(--text-muted)',
    marginTop: '2px',
    flexWrap: 'wrap',
  },
  resLinkBtn: {
    background: 'transparent',
    border: 'none',
    padding: 0,
    color: '#CBD5E1',
    fontWeight: '600',
    fontSize: '12px',
    cursor: 'pointer',
    textDecoration: 'underline',
    textDecorationColor: 'var(--border-strong)',
  },
  dateSpan: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
  },
  dishTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '11px',
    fontWeight: '700',
    color: 'var(--primary)',
    backgroundColor: 'rgba(204, 255, 0, 0.08)',
    border: '1px solid rgba(204, 255, 0, 0.25)',
    padding: '3px 9px',
    borderRadius: '999px',
    marginBottom: '10px',
  },
  commentText: {
    fontSize: '14px',
    lineHeight: '1.6',
    color: '#E2E8F0',
    margin: 0,
  },
};
