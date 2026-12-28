// The website's link previews and instant photo list are made when it is built, so it is rebuilt
// after photos change. Set RENDER_DEPLOY_HOOK_URL (Render: the website's Settings, Deploy Hook) to turn this on.
const WAIT = 5 * 60 * 1000; // a run of edits causes one rebuild, not one each
let timer;

module.exports = () => {
  const url = process.env.RENDER_DEPLOY_HOOK_URL;
  if (!url) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      const res = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(30000) });
      console.log(`Website rebuild requested: ${res.status}`);
    } catch (err) {
      console.error('Website rebuild failed:', err.name); // never log the URL: it is a secret
    }
  }, WAIT);
  timer.unref();
};
