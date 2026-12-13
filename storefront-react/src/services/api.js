/**
 * API Client Service for Yasha Storefront
 * Connects React Frontend to Express + MongoDB backend
 */

const API_BASE = '/api';

/**
 * Fetch products from MongoDB with optional category, search, sorting, and pagination
 */
export async function fetchProducts({ category, search, sort, filter, limit = 50, page = 1 } = {}) {
  try {
    const params = new URLSearchParams();
    if (category && category !== 'All Products') params.append('category', category);
    if (search) params.append('search', search);
    if (sort) params.append('sort', sort);
    if (filter) params.append('filter', filter);
    if (limit) params.append('limit', limit);
    if (page) params.append('page', page);

    const res = await fetch(`${API_BASE}/products?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('⚠️ MongoDB API unreachable, falling back to local dataset:', err.message);
    return null;
  }
}

/**
 * Fetch single product by id or slug
 */
export async function fetchProductById(id) {
  try {
    const res = await fetch(`${API_BASE}/products/${id}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn(`⚠️ Failed to fetch product ${id} from MongoDB:`, err.message);
    return null;
  }
}

/**
 * Fetch similar items in the same category
 */
export async function fetchSimilarProducts(id) {
  try {
    const res = await fetch(`${API_BASE}/products/${id}/similar`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('⚠️ Failed to fetch similar products from MongoDB:', err.message);
    return null;
  }
}

/**
 * Fetch category count stats from MongoDB aggregation
 */
export async function fetchCategoryStats() {
  try {
    const res = await fetch(`${API_BASE}/products/stats/categories`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('⚠️ Failed to fetch category stats from MongoDB:', err.message);
    return null;
  }
}

/**
 * Subscribe email to newsletter ("Join Our Table")
 */
export async function subscribeNewsletter(email, source = 'storefront') {
  try {
    const res = await fetch(`${API_BASE}/subscribers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, source }),
    });
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn('⚠️ Newsletter subscription failed:', err.message);
    return { success: false, message: err.message };
  }
}

/**
 * Create checkout order in MongoDB
 */
export async function createOrder(orderData) {
  try {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData),
    });
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn('⚠️ Order creation failed:', err.message);
    return { success: false, message: err.message };
  }
}

/**
 * Get user wishlist from MongoDB
 */
export async function getWishlist(userIdentifier) {
  try {
    const res = await fetch(`${API_BASE}/wishlist/${userIdentifier}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.productIds;
  } catch (err) {
    return null;
  }
}

/**
 * Toggle wishlist item in MongoDB
 */
export async function toggleWishlistApi(userIdentifier, productId) {
  try {
    const res = await fetch(`${API_BASE}/wishlist/${userIdentifier}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId }),
    });
    const data = await res.json();
    return data;
  } catch (err) {
    return null;
  }
}
