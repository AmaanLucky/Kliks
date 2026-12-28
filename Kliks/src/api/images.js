const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// Every call resolves to the JSON body; failures carry an `error` string and the HTTP `status`.
const request = async (path, { token, json, ...options } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(json);
  }
  const res = await fetch(`${BASE}/api${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;

  const error = data.error || 'Something went wrong. Please try again.';
  if (res.status === 401 && error.toLowerCase().includes('password changed')) {
    window.dispatchEvent(new CustomEvent('auth:password-changed', { detail: error }));
  }
  return { ...data, error, status: res.status };
};

export const getImages = (page = 1, limit = 100) => request(`/images?page=${page}&limit=${limit}`);

// Reads `pages` from each response, so it works whatever page size the server applies.
export const getAllImages = async () => {
  const first = await getImages(1);
  if (first.error) throw new Error(first.error);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.pages - 1) }, (_, i) => getImages(i + 2)),
  );
  const failed = rest.find((r) => r.error);
  if (failed) throw new Error(failed.error);
  return [first, ...rest].flatMap((r) => r.images);
};

export const login = (username, password) =>
  request('/auth/login', { method: 'POST', json: { username, password } });

export const logout = (token) =>
  request('/auth/logout', { method: 'POST', token, json: {}, keepalive: true }).catch(() => ({ error: 'logout-failed' }));

export const forgotPassword = () => request('/auth/forgot-password', { method: 'POST' });

export const verifyOtp = (otp) => request('/auth/verify-otp', { method: 'POST', json: { otp } });

export const resetPassword = (resetToken, newPassword) =>
  request('/auth/reset-password', { method: 'POST', json: { resetToken, newPassword } });

// formData: image, title, category, location, featured ('true' | 'false')
export const uploadImage = (formData, token) =>
  request('/upload', { method: 'POST', token, body: formData });

export const countVisit = () => request('/visit', { method: 'POST', keepalive: true });

export const countView = (id) => request(`/images/${id}/view`, { method: 'POST', keepalive: true });

export const getStats = (token) => request('/stats', { token });

export const getProfile = () => request('/profile');

// formData: image
export const updateProfile = (formData, token) =>
  request('/profile', { method: 'PUT', token, body: formData });

// changes: any of { title, category, location, featured, coords }
export const updateImage = (id, changes, token) =>
  request(`/images/${id}`, { method: 'PATCH', token, json: changes });

export const reorderImages = (ids, token) =>
  request('/images/order', { method: 'PUT', token, json: { ids } });

export const deleteImage = (id, token) => request(`/images/${id}`, { method: 'DELETE', token });

/** Resolves to { likes, version }: the photo's new total, and a number that rises with every change. */
export const sendLike = (id, liked, visitor) =>
  request(`/images/${id}/like`, { method: 'POST', json: { liked, visitor } });

/** Opens a stream of like counts. Returns a function that closes it. */
export const openLikeFeed = (onAll, onLike) => {
  let source;
  let timer;
  const connect = () => {
    source = new EventSource(`${BASE}/api/likes/live`);
    source.addEventListener('all', (e) => onAll(JSON.parse(e.data)));
    source.addEventListener('like', (e) => onLike(JSON.parse(e.data)));
    source.onerror = () => {
      // The browser reconnects after a dropped connection, but gives up when the server refuses.
      if (source.readyState === EventSource.CLOSED) timer = setTimeout(connect, 30000);
    };
  };
  connect();
  return () => {
    clearTimeout(timer);
    source.close();
  };
};
