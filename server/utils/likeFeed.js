// Pushes new like counts to every open page (server-sent events).
// It lives in memory, so it reaches everyone only while the API runs as a single instance.
const MAX_CLIENTS = 1000;
const clients = new Set();

// Numbers each change so a browser can ignore an older count that arrives late.
// Starting from the clock keeps the numbers rising across restarts.
let version = Date.now();
exports.current = () => version;
exports.next = () => ++version;

const write = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

exports.publish = change => clients.forEach(res => write(res, 'like', change));

exports.isFull = () => clients.size >= MAX_CLIENTS;

/** Keeps the response open. Changes made while `getAll` runs are sent as well, so none are missed. */
exports.subscribe = async (res, getAll) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  clients.add(res);
  res.on('close', () => clients.delete(res));
  try {
    write(res, 'all', await getAll());
  } catch (err) {
    console.error('Like feed failed:', err.message);
    res.end(); // the browser connects again by itself
  }
};

// Proxies drop connections that stay silent.
setInterval(() => clients.forEach(res => res.write(': still here\n\n')), 25000).unref();
