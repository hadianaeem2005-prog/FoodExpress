import { API_BASE_URL, apiFetch } from '../api/client';

const CUISINE_FALLBACKS = [
  {
    keywords: ['pizza', 'italian', 'pasta'],
    url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
  },
  {
    keywords: ['burger', 'fast food', 'grill', 'fries', 'sandwich'],
    url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
  },
  {
    keywords: ['desi', 'pakistani', 'karahi', 'biryani', 'bbq', 'tikka', 'kebab'],
    url: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80',
  },
  {
    keywords: ['chinese', 'asian', 'sushi', 'noodle', 'thai', 'ramen'],
    url: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
  },
  {
    keywords: ['cafe', 'coffee', 'dessert', 'bakery', 'cake', 'sweet'],
    url: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80',
  },
];

const GENERAL_FALLBACKS = [
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80',
];

/** Resolve a stored image path (relative `/uploads/...`, `/assets/...`, or full URL) for rendering. */
export function resolveImageUrl(rawUrl) {
  const value = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!value) return '';
  if (value.startsWith('/uploads/')) {
    return `${API_BASE_URL}${value}`;
  }
  return value;
}

/** Return the restaurant's custom photo or a cuisine/ID-based fallback photo. */
export function getRestaurantImage(item, idx = 0) {
  const custom = resolveImageUrl(item?.banner ?? item?.image_url ?? item?.image);
  if (custom) return custom;

  const cuisine = String(item?.cuisine ?? item?.category ?? '').toLowerCase();
  const matched = CUISINE_FALLBACKS.find((entry) =>
    entry.keywords.some((kw) => cuisine.includes(kw))
  );
  if (matched) return matched.url;

  const idNum = Number(item?.restaurant_id ?? item?.id ?? idx);
  const poolIndex = Math.abs(Number.isFinite(idNum) ? idNum : idx) % GENERAL_FALLBACKS.length;
  return GENERAL_FALLBACKS[poolIndex];
}

/** Upload a local image file or save/clear a restaurant's image URL. */
export async function saveRestaurantImage({
  restaurantId = 0,
  imageUrl = '',
  file = null,
  clear = false,
}) {
  if (file) {
    const formData = new FormData();
    formData.append('image', file);
    if (restaurantId > 0) {
      formData.append('restaurant_id', String(restaurantId));
    }
    return apiFetch('/restaurants.php', {
      method: 'POST',
      body: formData,
    });
  }

  return apiFetch('/restaurants.php', {
    method: 'POST',
    body: JSON.stringify({
      ...(restaurantId > 0 ? { restaurant_id: restaurantId } : {}),
      ...(clear ? { clear_image: true } : { image_url: imageUrl.trim() }),
    }),
  });
}
