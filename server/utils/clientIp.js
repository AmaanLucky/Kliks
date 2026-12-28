// Render's proxies append to X-Forwarded-For but keep whatever the client sent, so its
// first entry can be spoofed, and the last entry is only a proxy shared by many visitors.
// Cloudflare, which fronts every Render site, sets CF-Connecting-IP itself, so we use that,
// but only on Render (which sets RENDER=true). Elsewhere anyone could send the header.
module.exports = req =>
  (process.env.RENDER && req.get('CF-Connecting-IP')) || req.ip;
