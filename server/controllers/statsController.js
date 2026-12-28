const crypto = require('crypto');
const Image = require('../models/Image');
const Like = require('../models/Like');
const DailyCount = require('../models/DailyCount');
const isId = require('../utils/isId');
const likeFeed = require('../utils/likeFeed');

const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD = 30;
const BOTS = /bot|crawl|spider|slurp|facebookexternalhit/i;

const indiaDay = (time = Date.now()) => new Date(time + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

const countOne = async (req, image) => {
  if (BOTS.test(req.get('User-Agent') || '')) return;
  const add = () => DailyCount.updateOne({ day: indiaDay(), image }, { $inc: { count: 1 } }, { upsert: true });
  // Two first visitors of the day can both try to create the record; the second then finds it.
  await add().catch(err => (err.code === 11000 ? add() : Promise.reject(err)));
};

// POST /api/visit
exports.visit = async (req, res) => {
  await countOne(req, null);
  res.json({ message: 'Counted' });
};

// POST /api/images/:id/view
exports.view = async (req, res) => {
  const doc = isId(req.params.id) && await Image.exists({ _id: req.params.id });
  if (!doc) return res.status(404).json({ error: 'Image not found' });
  await countOne(req, doc._id);
  res.json({ message: 'Counted' });
};

// Changes to one photo run one after another, so each count belongs to a known moment.
const queues = new Map();
const inTurn = (id, job) => {
  const turn = (queues.get(id) ?? Promise.resolve()).then(job);
  const done = turn.catch(() => {}).then(() => {
    if (queues.get(id) === done) queues.delete(id);
  });
  queues.set(id, done);
  return turn;
};

// POST /api/images/:id/like  { liked, visitor } — visitor is a random id made by the browser
exports.like = async (req, res) => {
  const { liked, visitor } = req.body;
  if (typeof liked !== 'boolean' || typeof visitor !== 'string' || !/^[\w-]{16,64}$/.test(visitor)) {
    return res.status(400).json({ error: 'Invalid request.' });
  }
  const doc = isId(req.params.id) && await Image.exists({ _id: req.params.id });
  if (!doc) return res.status(404).json({ error: 'Image not found' });

  const _id = crypto.createHash('sha256').update(`${doc._id}:${visitor}`).digest('hex');
  const change = await inTurn(String(doc._id), async () => {
    if (liked) {
      await Like.create({ _id, image: doc._id })
        .catch(err => (err.code === 11000 ? null : Promise.reject(err))); // already liked
    } else {
      await Like.deleteOne({ _id });
    }
    return { id: doc._id, likes: await Like.countDocuments({ image: doc._id }), version: likeFeed.next() };
  });
  likeFeed.publish(change);
  res.json(change);
};

// GET /api/likes/live — an open stream: every count first, then each change as it happens
exports.live = async (req, res) => {
  if (likeFeed.isFull()) return res.status(503).json({ error: 'Too many open pages. Please try again later.' });
  await likeFeed.subscribe(res, async () => {
    const version = likeFeed.current(); // taken first: later changes arrive on their own
    return { version, likes: Object.fromEntries(await Like.countByImage()) };
  });
};

// GET /api/stats  (requires auth) — the last 30 days, plus likes of all time
exports.getStats = async (req, res) => {
  const days = Array.from({ length: PERIOD }, (_, i) => indiaDay(Date.now() - (PERIOD - 1 - i) * DAY_MS));
  const [counts, images, likes] = await Promise.all([
    DailyCount.find({ day: { $gte: days[0] } }).lean(),
    Image.find().select('_id').lean(),
    Like.countByImage(),
  ]);

  const byDay = new Map(days.map(day => [day, { day, visits: 0, views: 0 }]));
  const viewsByImage = new Map();
  for (const { day, image, count } of counts) {
    const total = byDay.get(day);
    if (!total) continue;
    if (!image) total.visits += count;
    else {
      total.views += count;
      viewsByImage.set(String(image), (viewsByImage.get(String(image)) ?? 0) + count);
    }
  }

  res.json({
    days: [...byDay.values()],
    photos: images.map(({ _id }) => ({ id: _id, likes: likes.get(String(_id)) ?? 0, views: viewsByImage.get(String(_id)) ?? 0 })),
  });
};
