// Empty VITE_API_URL in production = same-origin `/api` (recommended for cPanel).
const API_URL = (
  import.meta.env.VITE_API_URL !== undefined && import.meta.env.VITE_API_URL !== ''
    ? import.meta.env.VITE_API_URL
    : import.meta.env.PROD
      ? ''
      : 'http://localhost:3001'
).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, code, status = 500) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, auth = false, headers: extraHeaders = {} } = {}) {
  let response;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      credentials: 'include',
      headers: {
        // FormData sets its own multipart Content-Type (with boundary).
        ...(isForm ? {} : { 'Content-Type': 'application/json' }),
        ...(auth && localStorage.getItem('mubreda_token')
          ? { Authorization: `Bearer ${localStorage.getItem('mubreda_token')}` }
          : {}),
        ...extraHeaders,
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the server. Check that the API is running and VITE_API_URL is correct.',
      'NETWORK_ERROR',
      0,
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.message || 'Request failed. Please try again.',
      data.code || 'SERVER_ERROR',
      response.status,
    );
  }

  return data;
}

export async function registerAccount(payload) {
  return request('/api/auth/register', { method: 'POST', body: payload });
}

export async function loginAccount(payload) {
  const data = await request('/api/auth/login', { method: 'POST', body: payload });
  if (data?.data?.token) {
    localStorage.setItem('mubreda_token', data.data.token);
  }
  return data;
}

export async function logoutAccount() {
  try {
    await request('/api/auth/logout', { method: 'POST' });
  } finally {
    localStorage.removeItem('mubreda_token');
  }
}

export async function fetchMe() {
  return request('/api/auth/me', { auth: true });
}

export async function changePassword(payload) {
  return request('/api/auth/change-password', { method: 'POST', body: payload, auth: true });
}

export async function changeEmail(payload) {
  return request('/api/auth/change-email', { method: 'POST', body: payload, auth: true });
}

export async function fetchAccount() {
  return request('/api/account', { auth: true });
}

export async function fetchCharacters() {
  return request('/api/account/characters', { auth: true });
}

export async function unstuckCharacter(characterName) {
  return request('/api/account/tools/unstuck', {
    method: 'POST',
    body: { characterName },
    auth: true,
  });
}

export async function fetchServerInfo() {
  return request('/api/server');
}

export async function fetchAbout() {
  return request('/api/about');
}

export async function fetchAdminAbout() {
  return request('/api/admin/about', { auth: true });
}

export async function saveAdminAbout(payload) {
  return request('/api/admin/about', { method: 'PUT', body: payload, auth: true });
}

export async function resetAdminAbout() {
  return request('/api/admin/about/reset', { method: 'POST', auth: true });
}

export async function fetchGuides() {
  return request('/api/guides');
}

export async function fetchAdminGuides() {
  return request('/api/admin/guides', { auth: true });
}

export async function saveAdminGuides(payload) {
  return request('/api/admin/guides', { method: 'PUT', body: payload, auth: true });
}

export async function resetAdminGuides() {
  return request('/api/admin/guides/reset', { method: 'POST', auth: true });
}

export async function uploadAdminImage(file) {
  const form = new FormData();
  form.append('file', file);
  return request('/api/admin/uploads', { method: 'POST', body: form, auth: true });
}

export async function fetchRankings(type = 'level', { page = 1, pageSize = 20 } = {}) {
  return request(`/api/rankings/${type}?page=${page}&pageSize=${pageSize}`);
}

export async function fetchNews(lang = 'es') {
  return request(`/api/news?lang=${encodeURIComponent(lang)}`);
}

export async function fetchDownloads() {
  return request('/api/downloads');
}

export async function fetchShopCategories() {
  return request('/api/shop/categories');
}

export async function fetchMarketStatus() {
  return request('/api/market/status');
}

export async function fetchMarketListings(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      params.set(key, String(value));
    }
  });
  const query = params.toString();
  return request(`/api/market/listings${query ? `?${query}` : ''}`);
}

function marketMutation(path, body, requestKey) {
  const key = requestKey || globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return request(path, {
    method: 'POST',
    body,
    auth: true,
    headers: { 'Idempotency-Key': key },
  });
}

export async function fetchMarketInventory() {
  return request('/api/market/inventory', { auth: true });
}

export async function transferMarketInventory(payload, requestKey) {
  return marketMutation('/api/market/inventory/transfer', payload, requestKey);
}

export async function fetchMyMarket() {
  return request('/api/market/me', { auth: true });
}

export async function fetchMarketOffers() {
  return request('/api/market/offers', { auth: true });
}

export async function fetchMarketWallet() {
  return request('/api/market/wallet', { auth: true });
}

export function fetchMarketNotifications() {
  return request('/api/market/notifications', { auth: true });
}

export function markMarketNotificationRead(id = null) {
  return request('/api/market/notifications/read', { method: 'POST', body: { id }, auth: true });
}

export function fetchMarketSalesAudit(filters) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''));
  return request('/api/market/audit/sales?' + query, { auth: true });
}

export async function fetchMarketHistory() {
  return request('/api/market/history', { auth: true });
}

export async function publishMarketListing(payload) {
  return marketMutation('/api/market/listings', payload);
}

export async function cancelMarketListing(listingId) {
  return request(`/api/market/listings/${encodeURIComponent(listingId)}`, {
    method: 'DELETE',
    auth: true,
    headers: { 'Idempotency-Key': globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}` },
  });
}

export function editMarketListingPrice(listingId, priceComponents) {
  return marketMutation(`/api/market/listings/${encodeURIComponent(listingId)}/price`, { priceComponents });
}

export function extendMarketListing(listingId) {
  return marketMutation(`/api/market/listings/${encodeURIComponent(listingId)}/extend`, {});
}

export function buyMarketListing(listingId, priceComponents) {
  return marketMutation(`/api/market/listings/${encodeURIComponent(listingId)}/buy`, { priceComponents });
}

export async function makeMarketOffer(listingId, payload) {
  return marketMutation(`/api/market/listings/${encodeURIComponent(listingId)}/offers`, payload);
}

export async function decideMarketOffer(offerId, decision) {
  return marketMutation(`/api/market/offers/${encodeURIComponent(offerId)}/decision`, { decision });
}

export async function depositMarketBalance(payload, requestKey) {
  return marketMutation('/api/market/wallet/deposit', payload, requestKey);
}

export async function withdrawMarketBalance(payload, requestKey) {
  return marketMutation('/api/market/wallet/withdraw', payload, requestKey);
}

export async function fetchShopItems({ categoryId, q } = {}) {
  const params = new URLSearchParams();
  if (categoryId) params.set('categoryId', categoryId);
  if (q) params.set('q', q);
  const qs = params.toString();
  return request(`/api/shop/items${qs ? `?${qs}` : ''}`);
}

export async function purchaseShopItem(itemId) {
  return request('/api/shop/purchase', { method: 'POST', body: { itemId }, auth: true });
}

export async function fetchDonationPackages() {
  return request('/api/donations/packages');
}

export async function startDonationCheckout({ packageId, provider, amount, fiatCurrency }) {
  return request('/api/donations/checkout', {
    method: 'POST',
    body: {
      ...(packageId ? { packageId } : {}),
      provider,
      ...(amount != null && amount !== '' ? { amount, fiatCurrency } : {}),
    },
    auth: true,
  });
}

export async function completeMockDonation(transactionId) {
  return request('/api/donations/mock/complete', {
    method: 'POST',
    body: { transactionId },
    auth: true,
  });
}

export async function fetchDonationHistory() {
  return request('/api/donations/history', { auth: true });
}

export async function redeemGiftCode(code) {
  return request('/api/giftcodes/redeem', { method: 'POST', body: { code }, auth: true });
}

export async function fetchAdminDashboard() {
  return request('/api/admin/dashboard', { auth: true });
}

export async function fetchAdminVisits() {
  return request('/api/admin/visits', { auth: true });
}

const VISITOR_KEY = 'mubreda_vid';
const VISITOR_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let lastTracked = { path: '', at: 0 };

function visitorId() {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (VISITOR_RE.test(existing || '')) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return undefined;
  }
}

/** Fire-and-forget page view. Never throws into the UI. */
export function recordPageVisit(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/')) return;
  const lower = pathname.toLowerCase();
  if (
    lower.startsWith('/admin') ||
    lower.startsWith('/install') ||
    lower.startsWith('/api') ||
    lower.startsWith('/patches') ||
    lower.startsWith('/assets')
  ) {
    return;
  }
  const now = Date.now();
  if (lastTracked.path === pathname && now - lastTracked.at < 800) return;
  lastTracked = { path: pathname, at: now };
  fetch(`${API_URL}/api/visits`, {
    method: 'POST',
    credentials: 'include',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: pathname, visitorId: visitorId() }),
  }).catch(() => {});
}

export async function fetchAdminNews() {
  return request('/api/admin/news', { auth: true });
}

export async function createNewsAdmin(payload) {
  return request('/api/admin/news', { method: 'POST', body: payload, auth: true });
}

export async function deleteNewsAdmin(id) {
  return request(`/api/admin/news/${id}`, { method: 'DELETE', auth: true });
}

export async function fetchAdminDownloads() {
  return request('/api/admin/downloads', { auth: true });
}

export async function saveAdminDownload(payload) {
  return request('/api/admin/downloads', { method: 'POST', body: payload, auth: true });
}

export async function deleteAdminDownload(id) {
  return request(`/api/admin/downloads/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function createGiftCodeAdmin(payload) {
  return request('/api/admin/giftcodes', { method: 'POST', body: payload, auth: true });
}

export async function fetchAdminConfig() {
  return request('/api/admin/config', { auth: true });
}

export async function fetchAdminConfigFull() {
  return request('/api/admin/config-full', { auth: true });
}

export async function saveAdminSettings(payload) {
  return request('/api/admin/settings', { method: 'PUT', body: payload, auth: true });
}

export async function saveAdminConfigFull(payload) {
  return request('/api/admin/config-full', { method: 'PUT', body: payload, auth: true });
}

export async function fetchAdminAccounts(q) {
  return request(`/api/admin/accounts/search?q=${encodeURIComponent(q)}`, { auth: true });
}

export async function fetchAdminDonationPackages() {
  return request('/api/admin/donations/packages', { auth: true });
}

export async function saveAdminDonationPackage(payload) {
  return request('/api/admin/donations/packages', { method: 'POST', body: payload, auth: true });
}

export async function deleteAdminDonationPackage(id) {
  return request(`/api/admin/donations/packages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function fetchAdminSecrets() {
  return request('/api/admin/secrets', { auth: true });
}

export async function saveAdminSecrets(payload) {
  return request('/api/admin/secrets', { method: 'PUT', body: payload, auth: true });
}

export async function fetchAdminLogs(limit = 100) {
  return request(`/api/admin/logs?limit=${limit}`, { auth: true });
}

export async function checkApiHealth() {
  try {
    const response = await fetch(`${API_URL}/api/health`);
    return response.ok;
  } catch {
    return false;
  }
}
