// CORS_ORIGIN can list several addresses: https://kliks.in,https://www.kliks.in
module.exports = (value = '') => {
  const origins = value.split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
  return origins.length > 1 ? origins : origins[0] || '*';
};
