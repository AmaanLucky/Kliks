// Runs against a throwaway in-memory MongoDB. ImageKit and email are stubbed.
// The first run downloads a MongoDB binary; set MONGOMS_SYSTEM_BINARY to use an installed mongod.
Object.assign(process.env, {
  JWT_SECRET: 'test-secret-test-secret-test-secret',
  ADMIN_USERNAME: 'owner',
  ADMIN_PASSWORD: 'seed-password',
  ADMIN_EMAIL: 'owner@example.test',
  RESEND_API_KEY: 'test',
  IMAGEKIT_PUBLIC_KEY: 'test',
  IMAGEKIT_PRIVATE_KEY: 'test',
  IMAGEKIT_URL_ENDPOINT: 'https://images.example.test',
  CORS_ORIGIN: 'https://site.example.test',
  RENDER: 'true', // lets each test use its own client IP
});
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server-core');

const imagekit = require('../utils/imagekit');
const mailer = require('../utils/mailer');
const setupAdmin = require('../utils/setupAdmin');
const Admin = require('../models/Admin');
const Image = require('../models/Image');
const Session = require('../models/Session');
const Profile = require('../models/Profile');
const Like = require('../models/Like');
const DailyCount = require('../models/DailyCount');
const corsOrigin = require('../utils/corsOrigin');
const app = require('../app');

const PASSWORD = 'old plain password';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(20).fill(0)]);
const quiet = console.error;
let mongo, server, base, ip, emails, uploads, ikExtra, ipCount = 0;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  await mongoose.connect(mongo.getUri());
  await Promise.all([Admin.init(), Session.init(), Like.init(), DailyCount.init()]);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  console.error = quiet;
  server?.close();
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  console.error = () => {};
  ip = `10.0.0.${++ipCount}`;
  emails = [];
  uploads = [];
  ikExtra = {};
  mailer.sendMail = async mail => { emails.push(mail); };
  imagekit.upload = async options => {
    uploads.push(options);
    return { url: `https://images.example.test/${options.fileName}`, fileId: 'file1', width: 4000, height: 3000, ...ikExtra };
  };
  imagekit.deleteFile = async () => {};
  await Promise.all([Admin.deleteMany(), Image.deleteMany(), Session.deleteMany(), Profile.deleteMany(), Like.deleteMany(), DailyCount.deleteMany()]);
  // the shape the live database has today
  await Admin.collection.insertOne({ username: 'owner', password: PASSWORD });
  await setupAdmin();
});

const call = async (method, path, body, token) => {
  const headers = { 'CF-Connecting-IP': ip };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    if (typeof body !== 'string') body = JSON.stringify(body);
  }
  const res = await fetch(base + path, { method, headers, body });
  return { status: res.status, headers: res.headers, body: await res.json() };
};
const login = async (password = PASSWORD) => (await call('POST', '/api/auth/login', { username: 'owner', password })).body.token;
const otpFrom = mail => mail.html.match(/\b\d{6}\b/)[0];
const requestOtp = async () => {
  const res = await call('POST', '/api/auth/forgot-password');
  assert.equal(res.status, 200);
  return otpFrom(emails.at(-1));
};
const wrongOtp = otp => (otp === '123456' ? '654321' : '123456');
const form = (fields, file = JPEG, name = 'photo.jpg', type = 'image/jpeg') => {
  const data = new FormData();
  if (file) data.append('image', new Blob([file], { type }), name);
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
};
const addOld = (title, createdAt) =>
  Image.collection.insertOne({ title, imageUrl: `https://x.test/${title}`, fileId: '', createdAt: new Date(createdAt) })
    .then(r => String(r.insertedId));
const titles = async () => (await call('GET', '/api/images')).body.images.map(i => i.title);

test('an existing plaintext password is hashed once and keeps working', async () => {
  const stored = (await Admin.findOne()).password;
  assert.match(stored, /^\$2[aby]\$12\$/);
  await setupAdmin();
  assert.equal((await Admin.findOne()).password, stored);
  const token = await login();
  const { exp, iat } = jwt.decode(token);
  assert.equal(exp - iat, 2 * 60 * 60);
  assert.equal(await login('wrong'), undefined);
  assert.equal(await login(stored), undefined);
});

test('a new admin is seeded with a hashed password', async () => {
  await Admin.deleteMany();
  await setupAdmin();
  assert.match((await Admin.findOne()).password, /^\$2/);
  assert.ok(await login('seed-password'));
});

test('odd input gets a 4xx JSON error and never stops the server', async () => {
  const bad = [
    ['/api/auth/login', { username: { $foo: 1 }, password: 'x' }],
    ['/api/auth/login', { username: { $ne: null }, password: { $ne: null } }],
    ['/api/auth/login', []],
    ['/api/auth/login', '{broken'],
    ['/api/auth/verify-otp', { otp: { $ne: 1 } }],
    ['/api/auth/reset-password', { resetToken: {}, newPassword: [] }],
  ];
  for (const [path, body] of bad) {
    const res = await call('POST', path, body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(typeof res.body.error, 'string');
  }
  const unknown = await call('GET', '/api/nope');
  assert.deepEqual([unknown.status, unknown.body], [404, { error: 'Not found' }]);
  const huge = await call('POST', '/api/auth/login', { username: 'a'.repeat(200 * 1024), password: 'x' });
  assert.equal(huge.status, 413);
  assert.equal((await call('GET', '/health')).status, 200);
});

test('internal errors are not shown to the client', async t => {
  t.mock.method(Image, 'countDocuments', async () => { throw new Error('secret detail'); });
  const res = await call('GET', '/api/images');
  assert.equal(res.status, 500);
  assert.doesNotMatch(JSON.stringify(res.body), /secret detail/);
});

test('login is rate limited per client IP, ignoring a spoofed X-Forwarded-For', async () => {
  const attempt = n => fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, 'X-Forwarded-For': `1.2.3.${n}` },
    body: JSON.stringify({ username: 'nobody', password: 'x' }),
  });
  for (let n = 0; n < 10; n++) assert.equal((await attempt(n)).status, 401);
  const blocked = await attempt(11);
  assert.equal(blocked.status, 429);
  assert.equal(typeof (await blocked.json()).error, 'string');
  ip = '10.9.9.9';
  assert.equal((await attempt(12)).status, 401);
});

test('password reset works once, ends old sessions and explains why', async () => {
  const oldToken = await login();
  await new Promise(resolve => setTimeout(resolve, 1100)); // token times are whole seconds
  const otp = await requestOtp();
  assert.doesNotMatch(JSON.stringify(await Admin.findOne().lean()), new RegExp(`\\b${otp}\\b`));

  const { resetToken } = (await call('POST', '/api/auth/verify-otp', { otp })).body;
  assert.ok(resetToken);
  assert.equal((await call('POST', '/api/auth/verify-otp', { otp })).status, 400);

  const reset = newPassword => call('POST', '/api/auth/reset-password', { resetToken, newPassword });
  assert.match((await reset('ninechars')).body.error, /at least 10/);
  assert.equal((await reset('x'.repeat(73))).status, 400);
  assert.equal((await call('DELETE', '/api/images/x', null, resetToken)).status, 401);
  assert.equal((await reset('a brand new password')).status, 200);
  assert.equal((await reset('another new password')).status, 400);

  const expired = await call('DELETE', '/api/images/x', null, oldToken);
  assert.equal(expired.status, 401);
  assert.match(expired.body.error, /Password changed/);
  assert.equal(await login(), undefined);
  const token = await login('a brand new password');
  assert.equal((await call('DELETE', '/api/images/x', null, token)).status, 404);
});

test('five wrong OTPs from different addresses, sent together, kill the code', async () => {
  const otp = await requestOtp();
  const guesses = await Promise.all(Array.from({ length: 5 }, (_, n) => fetch(`${base}/api/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': `10.1.1.${n}` },
    body: JSON.stringify({ otp: wrongOtp(otp) }),
  })));
  assert.ok(guesses.every(res => res.status === 400));
  assert.equal((await call('POST', '/api/auth/verify-otp', { otp })).status, 400);
});

test('OTP expiry, cooldown, daily cap and failed email', async () => {
  let otp = await requestOtp();
  assert.equal((await call('POST', '/api/auth/forgot-password')).status, 429);
  assert.equal(emails.length, 1);

  await Admin.updateOne({}, { 'reset.expiresAt': new Date(Date.now() - 1) });
  assert.equal((await call('POST', '/api/auth/verify-otp', { otp })).status, 400);

  await Admin.updateOne({}, { 'reset.sentAt': new Date(0), 'reset.sentToday': 10 });
  assert.equal((await call('POST', '/api/auth/forgot-password')).status, 429);

  await Admin.updateOne({}, { 'reset.dayStart': new Date(0) });
  mailer.sendMail = async () => { throw new Error('mail down'); };
  assert.equal((await call('POST', '/api/auth/forgot-password')).status, 500);
  mailer.sendMail = async mail => { emails.push(mail); };
  otp = await requestOtp(); // no cooldown after a failed send
  assert.equal((await call('POST', '/api/auth/verify-otp', { otp })).status, 200);
});

test('logout ends the session; other algorithms are refused; sessions expire', async () => {
  const token = await login();
  await call('POST', '/api/auth/logout', { token });
  assert.equal((await call('DELETE', '/api/images/x', null, token)).status, 401);

  const claims = jwt.decode(await login());
  const hs512 = jwt.sign(claims, process.env.JWT_SECRET, { algorithm: 'HS512' });
  assert.equal((await call('DELETE', '/api/images/x', null, hs512)).status, 401);

  const ttl = (await Session.collection.indexes()).find(index => index.key.createdAt);
  assert.equal(ttl.expireAfterSeconds, 7 * 24 * 60 * 60);
});

test('old photos return null / default for the new fields', async () => {
  const id = await addOld('old', '2024-01-01');
  const expected = {
    id, src: 'https://x.test/old', title: 'old', createdAt: '2024-01-01T00:00:00.000Z',
    category: null, location: null, featured: null, order: 0, width: null, height: null, camera: null, coords: null, likes: 0,
  };
  assert.deepEqual((await call('GET', `/api/images/${id}`)).body, expected);
  assert.deepEqual((await call('GET', '/api/images')).body, { images: [expected], total: 1, page: 1, pages: 1 });

  const token = await login();
  const patched = await call('PATCH', `/api/images/${id}`, { category: '', location: '', featured: false }, token);
  assert.deepEqual(patched.body, { ...expected, category: '', location: '', featured: false });
  assert.deepEqual((await call('GET', `/api/images/${id}`)).body, patched.body);
});

test('unknown and malformed ids give 404', async () => {
  const token = await login();
  for (const id of ['nope', 'twelve chars', '507f1f77bcf86cd799439011']) {
    const path = `/api/images/${encodeURIComponent(id)}`;
    assert.equal((await call('GET', path)).status, 404);
    assert.equal((await call('PATCH', path, { title: 'x' }, token)).status, 404);
    assert.equal((await call('DELETE', path, null, token)).status, 404);
  }
});

test('paging', async () => {
  for (let n = 1; n <= 25; n++) await addOld(`p${n}`, Date.UTC(2024, 0, n));
  const get = async query => (await call('GET', `/api/images${query}`)).body;
  const first = await get('');
  assert.deepEqual([first.images.length, first.images[0].title, first.total, first.pages], [20, 'p25', 25, 2]);
  assert.equal((await get('?page=2')).images.length, 5);
  assert.equal((await get('?limit=1000')).images.length, 25);
  assert.deepEqual((await get('?limit=10&page=3')).images.map(i => i.title), ['p5', 'p4', 'p3', 'p2', 'p1']);
  for (const query of ['?limit=-5', '?page=abc', '?page[a]=1', '?page=99999999999999999999999']) {
    assert.ok(Array.isArray((await get(query)).images), query);
  }
});

test('upload stores size and camera, never GPS', async () => {
  ikExtra = { metadata: { exif: {
    image: { Make: 'OnePlus', Model: 'CPH2447', Orientation: 6 },
    exif: { FNumber: 1.8, ExposureTime: 0.004, ISO: 100, FocalLength: 5.59, ExifImageWidth: 4000, ExifImageHeight: 3000 },
    gps: { GPSLatitude: [17, 23, 1], GPSLongitude: [78, 28, 1] },
  } } };
  const token = await login();
  const res = await call('POST', '/api/upload',
    form({ title: ' Tracks ', category: 'railways', location: 'Hyderabad', featured: 'true' }, JPEG, '../my photo?.php'), token);
  assert.equal(res.status, 201);
  const { id, src, createdAt, ...rest } = res.body;
  assert.deepEqual(rest, {
    title: 'Tracks', category: 'railways', location: 'Hyderabad', featured: true, order: 1, coords: null, likes: 0, width: 3000, height: 4000,
    camera: { make: 'OnePlus', model: 'CPH2447', aperture: 'f/1.8', shutter: '1/250s', iso: '100', focalLength: '5.6mm' },
  });
  assert.match(uploads[0].fileName, /^\d+_[A-Za-z0-9_-]+\.jpg$/);
  assert.deepEqual(uploads[0].responseFields, ['metadata']);
  assert.doesNotMatch(JSON.stringify(await Image.findById(id).lean()), /gps/i);
});

test('upload with only a title stores explicit empty values', async () => {
  const res = await call('POST', '/api/upload', form({ title: 'Plain' }), await login());
  const { category, location, featured, camera } = res.body;
  assert.deepEqual([category, location, featured, camera], ['', '', false, null]);
  const stored = await Image.findById(res.body.id).lean();
  assert.deepEqual([stored.category, stored.location, stored.featured], ['', '', false]);
});

test('upload refuses anything that is not a real, small enough image', async () => {
  const token = await login();
  const post = (data, auth = token) => call('POST', '/api/upload', data, auth);
  assert.equal((await post(form({ title: 'x' }), null)).status, 401);
  assert.equal((await post(form({ title: 'x' }, null))).status, 400);
  assert.equal((await post(form({ title: ' ' }))).status, 400);
  assert.equal((await post(form({ title: 'x', category: 'cats' }))).status, 400);
  assert.equal((await post(form({ title: 'x', featured: 'maybe' }))).status, 400);
  assert.equal((await post(form({ title: 'x' }, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')))).status, 400);
  const two = form({ title: 'x' });
  two.append('image', new Blob([JPEG]), 'b.jpg');
  assert.equal((await post(two)).status, 400);
  const big = await post(form({ title: 'x' }, Buffer.concat([JPEG, Buffer.alloc(25 * 1024 * 1024)])));
  assert.equal(big.status, 413);
  assert.match(big.body.error, /25 MB/);
  assert.equal(uploads.length, 0);

  imagekit.upload = async () => { throw new Error('down'); };
  assert.equal((await post(form({ title: 'x' }))).status, 502);
  assert.equal(await Image.countDocuments(), 0);
});

test('profile photo: needs login, replaces the old file, stays out of the gallery', async () => {
  const deleted = [];
  imagekit.deleteFile = async id => { deleted.push(id); };
  const token = await login();
  const put = (data, auth = token) => call('PUT', '/api/profile', data, auth);
  assert.deepEqual((await call('GET', '/api/profile')).body, { src: null });
  assert.equal((await put(form({}), null)).status, 401);
  assert.equal((await put(form({}, null))).status, 400);
  assert.equal((await put(form({}, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')))).status, 400);
  assert.equal(uploads.length, 0);

  const first = await put(form({}));
  assert.equal(first.status, 200);
  assert.equal(uploads[0].folder, '/KliksImages/profile');
  assert.deepEqual(deleted, []);
  assert.equal((await call('GET', '/api/profile')).body.src, first.body.src);

  const second = await put(form({}, JPEG, 'second.jpg'));
  assert.deepEqual(deleted, ['file1']);
  assert.match(second.body.src, /second/);
  assert.equal(await Profile.countDocuments(), 1);
  assert.equal(await Image.countDocuments(), 0);

  imagekit.upload = async () => { throw new Error('down'); };
  assert.equal((await put(form({}))).status, 502);
  assert.equal((await call('GET', '/api/profile')).body.src, second.body.src);
});

test('png, webp, avif and heic are recognised', () => {
  const { detectType } = require('../utils/imageFile');
  const ftyp = brands => Buffer.concat([Buffer.from([0, 0, 0, 8 + brands.length]), Buffer.from(`ftyp${brands}`)]);
  assert.equal(detectType(Buffer.from('89504e470d0a1a0a0000000d', 'hex')), 'png');
  assert.equal(detectType(Buffer.from('RIFF0000WEBPVP8 ')), 'webp');
  assert.equal(detectType(ftyp('avif0000avif')), 'avif');
  assert.equal(detectType(ftyp('mif10000mif1avif')), 'avif');
  assert.equal(detectType(ftyp('heic0000mif1heic')), 'heic');
  assert.equal(detectType(ftyp('isom0000isom')), null);
});

test('PATCH checks its input and needs login', async () => {
  const id = await addOld('a', '2024-01-01');
  const token = await login();
  const patch = (body, auth = token) => call('PATCH', `/api/images/${id}`, body, auth);
  assert.equal((await patch({ title: 'b' }, null)).status, 401);
  for (const body of [{}, { title: '' }, { title: { a: 1 } }, { category: 'cats' }, { featured: 'true' }, { location: 5 }, { order: 9 }, { location: 'x'.repeat(201) }]) {
    assert.equal((await patch(body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await patch({ title: ' b ', imageUrl: 'evil' })).body.title, 'b');
  assert.equal((await Image.findById(id)).imageUrl, 'https://x.test/a');
});

test('reorder, then a new upload still comes first', async () => {
  const [a, b, c] = [await addOld('a', '2024-01-01'), await addOld('b', '2024-01-02'), await addOld('c', '2024-01-03')];
  const token = await login();
  await call('POST', '/api/upload', form({ title: 'd' }), token);
  assert.deepEqual(await titles(), ['d', 'c', 'b', 'a']);
  const d = String((await Image.findOne({ title: 'd' }))._id);

  const put = (ids, auth = token) => call('PUT', '/api/images/order', { ids }, auth);
  assert.equal((await put([a, b, c, d], null)).status, 401);
  assert.equal((await put([a, b])).status, 400);
  assert.equal((await put([a, a, b, c])).status, 400);
  assert.equal((await put(['x'])).status, 400);
  assert.equal((await put('x')).status, 400);
  assert.deepEqual(await titles(), ['d', 'c', 'b', 'a']);

  const saved = await put([b, d, a, c]);
  assert.equal(saved.status, 200);
  assert.equal(typeof saved.body.message, 'string');
  assert.deepEqual(await titles(), ['b', 'd', 'a', 'c']);

  await call('POST', '/api/upload', form({ title: 'e' }), token);
  assert.deepEqual(await titles(), ['e', 'b', 'd', 'a', 'c']);
  assert.equal((await call('DELETE', `/api/images/${d}`, null, token)).status, 200);
  assert.deepEqual(await titles(), ['e', 'b', 'a', 'c']);
});

test('headers and CORS preflight', async () => {
  const res = await fetch(`${base}/api/images/x`, {
    method: 'OPTIONS',
    headers: { Origin: 'https://site.example.test', 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'authorization,content-type' },
  });
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://site.example.test');
  assert.match(res.headers.get('access-control-allow-methods'), /PUT,PATCH,DELETE/);
  const { headers } = await call('GET', '/health');
  assert.equal(headers.get('x-powered-by'), null);
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
});

test('likes count once per visitor and can be taken back', async () => {
  const [a, b] = [await addOld('a', '2024-01-01'), await addOld('b', '2024-01-02')];
  const like = (id, liked, visitor) => call('POST', `/api/images/${id}/like`, { liked, visitor });
  const [one, two] = ['visitor-one-1234567', 'visitor-two-1234567'];
  assert.equal((await like(a, true, one)).body.likes, 1);
  assert.equal((await like(a, true, one)).body.likes, 1);
  assert.equal((await like(a, true, two)).body.likes, 2);
  assert.equal((await like(b, true, one)).body.likes, 1);
  assert.equal((await like(a, false, one)).body.likes, 1);
  assert.equal((await like(a, false, one)).body.likes, 1);
  assert.equal((await call('GET', `/api/images/${a}`)).body.likes, 1);

  await Promise.all(Array.from({ length: 5 }, () => like(a, true, one)));
  assert.equal((await call('GET', `/api/images/${a}`)).body.likes, 2);

  assert.equal(JSON.stringify(await Like.find().lean()).includes('visitor'), false);
  for (const body of [{}, { liked: 'yes', visitor: one }, { liked: true, visitor: 'short' }, { liked: true, visitor: { $ne: 1 } }]) {
    assert.equal((await call('POST', `/api/images/${a}/like`, body)).status, 400);
  }
  assert.equal((await like('0'.repeat(24), true, one)).status, 404);
});

test('likes stay exact when many visitors like and unlike at once', async () => {
  const photos = [await addOld('a', '2024-01-01'), await addOld('b', '2024-01-02'), await addOld('c', '2024-01-03')];
  const send = (n, id, liked) => fetch(`${base}/api/images/${id}/like`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': `10.9.${n}.1` },
    body: JSON.stringify({ liked, visitor: `visitor-number-${n}-abcdef` }),
  }).then(async r => { assert.equal(r.status, 200); return (await r.json()).likes; });

  // 25 visitors, each making 30 random changes in order, all at the same time
  const model = photos.map(() => new Set());
  await Promise.all(Array.from({ length: 25 }, async (_, n) => {
    for (let i = 0; i < 30; i++) {
      const p = Math.floor(Math.random() * 3), liked = Math.random() < 0.6;
      const count = await send(n, photos[p], liked);
      assert.ok(count >= (liked ? 1 : 0) && count <= 25);
      model[p][liked ? 'add' : 'delete'](n);
    }
  }));
  const listed = (await call('GET', '/api/images')).body.images;
  photos.forEach((id, p) => assert.equal(listed.find(i => i.id === id).likes, model[p].size));

  // everyone takes everything back
  await Promise.all(photos.flatMap(id => Array.from({ length: 25 }, (_, n) => send(n, id, false))));
  assert.ok((await call('GET', '/api/images')).body.images.every(i => i.likes === 0));

  // likes survive an edit, and go when the photo goes
  await send(1, photos[0], true);
  const token = await login();
  assert.equal((await call('PATCH', `/api/images/${photos[0]}`, { title: 'new', likes: 99 }, token)).body.likes, 1);
  await call('DELETE', `/api/images/${photos[0]}`, null, token);
  assert.equal(await Like.countDocuments(), 0);
});

test('open pages are told about every like, in order', async () => {
  const id = await addOld('a', '2024-01-01');
  const like = (n, liked = true) => call('POST', `/api/images/${id}/like`, { liked, visitor: `live-visitor-number-${n}` });
  await like(0);
  const abort = new AbortController();
  const res = await fetch(`${base}/api/likes/live`, { headers: { 'CF-Connecting-IP': ip }, signal: abort.signal });
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  let text = '';
  const reading = (async () => { for await (const chunk of res.body) text += Buffer.from(chunk); })().catch(() => {});
  const events = () => [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map(m => ({ type: m[1], ...JSON.parse(m[2]) }));
  const until = async n => { for (let i = 0; i < 100 && events().length < n; i++) await new Promise(r => setTimeout(r, 20)); };
  await until(1);
  assert.deepEqual([events()[0].type, events()[0].likes], ['all', { [id]: 1 }]);

  await Promise.all(Array.from({ length: 10 }, (_, n) => like(n + 1)));
  await like(0, false);
  await until(12);
  const changes = events().slice(1);
  assert.deepEqual(changes.map(e => e.likes), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 10]);
  assert.ok(changes.every((e, i) => e.version > (changes[i - 1] ?? events()[0]).version));
  assert.equal(text.includes('visitor'), false);
  abort.abort();
  await reading;
});

test('one address can only send so many likes', async () => {
  const id = await addOld('a', '2024-01-01');
  const results = await Promise.all(Array.from({ length: 160 }, (_, n) =>
    call('POST', `/api/images/${id}/like`, { liked: true, visitor: `script-visitor-${n}-xyz` })));
  assert.equal(results.filter(r => r.status === 200).length, 150);
  assert.equal(results.filter(r => r.status === 429).length, 10);
  assert.equal(await Like.countDocuments(), 150);
});

test('views and visits are counted per day, for the admin only', async () => {
  const [a, b] = [await addOld('a', '2024-01-01'), await addOld('b', '2024-01-02')];
  const view = id => call('POST', `/api/images/${id}/view`);
  await Promise.all([view(a), view(a), view(a), view(b), call('POST', '/api/visit'), call('POST', '/api/visit')]);
  assert.equal((await view('0'.repeat(24))).status, 404);
  await fetch(`${base}/api/visit`, { method: 'POST', headers: { 'User-Agent': 'Googlebot/2.1' } });
  await DailyCount.create({ day: '2020-01-01', image: a, count: 50 });

  assert.equal((await call('GET', '/api/stats')).status, 401);
  const token = await login();
  const { body } = await call('GET', '/api/stats', null, token);
  assert.equal(body.days.length, 30);
  assert.deepEqual([body.days.at(-1).visits, body.days.at(-1).views, body.days[0].views], [2, 4, 0]);
  assert.equal(body.photos.find(p => p.id === a).views, 3);

  await call('DELETE', `/api/images/${a}`, null, token);
  assert.equal(await DailyCount.countDocuments({ image: a }), 0);
});

test('map position can be set, checked and cleared', async () => {
  const token = await login();
  const { body } = await call('POST', '/api/upload', form({ title: 'x', lat: '17.36', lng: '78.47' }), token);
  assert.deepEqual(body.coords, { lat: 17.36, lng: 78.47 });
  assert.equal((await call('POST', '/api/upload', form({ title: 'x', lat: 'a', lng: '1' }), token)).status, 400);
  const patch = coords => call('PATCH', `/api/images/${body.id}`, { coords }, token);
  for (const bad of [{ lat: 91, lng: 0 }, { lat: '17', lng: 78 }, {}, 'x', [1, 2]]) assert.equal((await patch(bad)).status, 400);
  assert.deepEqual((await patch({ lat: 1, lng: 2, extra: 3 })).body.coords, { lat: 1, lng: 2 });
  assert.equal((await patch(null)).body.coords, null);
});

test('CORS_ORIGIN accepts one address or several', () => {
  assert.equal(corsOrigin(undefined), '*');
  assert.equal(corsOrigin('https://a.test/'), 'https://a.test');
  assert.deepEqual(corsOrigin('https://a.test, https://b.test/'), ['https://a.test', 'https://b.test']);
});
