const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const Session = require('../models/Session');
const mailer = require('../utils/mailer');
const clientIp = require('../utils/clientIp');
const passwords = require('../utils/passwords');

const OTP_MINUTES = 10;
const OTP_ATTEMPTS = 5;
const OTP_COOLDOWN_SECONDS = 60;
// Without a cap, someone could keep requesting codes and get 5 more guesses each time.
const OTPS_PER_DAY = 10;
const DAY = 24 * 60 * 60 * 1000;

const isText = value => typeof value === 'string' && value !== '';
const signToken = (payload, expiresIn) => jwt.sign(payload, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn });
const readToken = token => jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

// Keyed, because a plain hash of six digits can be reversed by trying them all.
const hashOtp = otp => crypto.createHmac('sha256', process.env.JWT_SECRET).update(`otp:${otp}`).digest('hex');

// POST /api/auth/login
exports.login = async (req, res) => {
  const { username, password } = req.body;
  if (!isText(username) || !isText(password)) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const admin = await Admin.findOne({ username });
  const matches = await passwords.verify(password, admin && admin.password);
  if (!admin || !matches) return res.status(401).json({ error: 'Invalid credentials' });

  const session = await Session.create({
    adminId: admin._id,
    ip: clientIp(req),
    userAgent: (req.get('User-Agent') || '').slice(0, 300),
  });
  res.json({ token: signToken({ username, jti: session._id.toString() }, '2h') });
};

// POST /api/auth/forgot-password — generate OTP and email it
exports.forgotPassword = async (req, res) => {
  const admin = await Admin.findOne({ username: process.env.ADMIN_USERNAME });
  if (!admin) return res.status(500).json({ error: 'Failed to send OTP. Try again.' });

  const now = Date.now();
  const { sentAt, dayStart, sentToday } = admin.reset;
  if (sentAt && now - sentAt < OTP_COOLDOWN_SECONDS * 1000) {
    return res.status(429).json({ error: 'An OTP was just sent. Wait a minute before asking for another.' });
  }
  const sameDay = dayStart && now - dayStart < DAY;
  if (sameDay && sentToday >= OTPS_PER_DAY) {
    return res.status(429).json({ error: 'Too many OTP requests today. Try again tomorrow.' });
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashOtp(otp);
  // Matching on the old sentAt lets only one of several simultaneous requests through.
  const claimed = await Admin.updateOne({ _id: admin._id, 'reset.sentAt': sentAt || null }, {
    'reset.otpHash':   otpHash,
    'reset.expiresAt': new Date(now + OTP_MINUTES * 60 * 1000),
    'reset.attempts':  0,
    'reset.sentAt':    new Date(now),
    'reset.dayStart':  sameDay ? dayStart : new Date(now),
    'reset.sentToday': sameDay ? sentToday + 1 : 1,
  });
  if (!claimed.modifiedCount) {
    return res.status(429).json({ error: 'An OTP was just sent. Wait a minute before asking for another.' });
  }

  try {
    await mailer.sendMail({
      from: 'Kliks Admin <onboarding@resend.dev>',
      to: process.env.ADMIN_EMAIL,
      subject: 'Kliks Admin — Your OTP',
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:auto;">
          <h2 style="margin-bottom:8px;">Kliks Admin</h2>
          <p style="color:#555;">Use this OTP to reset your password. It expires in ${OTP_MINUTES} minutes.</p>
          <div style="background:#f4f4f4;padding:16px 20px;border-radius:8px;font-size:32px;letter-spacing:8px;font-weight:bold;margin:16px 0;text-align:center;">
            ${otp}
          </div>
          <p style="color:#999;font-size:12px;">If you didn't request this, ignore this email.</p>
        </div>
      `,
    });
    res.json({ message: 'OTP sent to your registered email.' });
  } catch (err) {
    console.error('OTP email failed:', err.message);
    // drop the unsent OTP and its cooldown so the owner can retry at once
    await Admin.updateOne({ _id: admin._id, 'reset.otpHash': otpHash }, { $unset: { 'reset.otpHash': 1, 'reset.sentAt': 1 } });
    res.status(500).json({ error: 'Failed to send OTP. Try again.' });
  }
};

// POST /api/auth/verify-otp — verify OTP, return a short-lived reset token
exports.verifyOtp = async (req, res) => {
  const { otp } = req.body;
  if (!isText(otp)) return res.status(400).json({ error: 'OTP is required.' });

  // Count the attempt before checking it, in one step, so parallel guesses cannot pass the cap.
  const admin = await Admin.findOneAndUpdate({
    username: process.env.ADMIN_USERNAME,
    'reset.otpHash':   { $exists: true },
    'reset.expiresAt': { $gt: new Date() },
    'reset.attempts':  { $lt: OTP_ATTEMPTS },
  }, { $inc: { 'reset.attempts': 1 } });

  const otpHash = hashOtp(otp);
  const matches = admin && crypto.timingSafeEqual(Buffer.from(otpHash), Buffer.from(admin.reset.otpHash));
  if (!matches) return res.status(400).json({ error: 'Invalid or expired OTP.' });

  const tokenId = crypto.randomUUID();
  const used = await Admin.updateOne({ _id: admin._id, 'reset.otpHash': otpHash }, {
    $set: { 'reset.tokenId': tokenId },
    $unset: { 'reset.otpHash': 1 },
  });
  if (!used.modifiedCount) return res.status(400).json({ error: 'Invalid or expired OTP.' });

  res.json({ resetToken: signToken({ type: 'password-reset', tokenId }, '15m') });
};

// POST /api/auth/reset-password — validate reset token, update password in DB
exports.resetPassword = async (req, res) => {
  const { resetToken, newPassword } = req.body;
  if (!isText(resetToken) || !isText(newPassword)) return res.status(400).json({ error: 'Missing fields.' });
  if (newPassword.length < passwords.MIN_LENGTH) {
    return res.status(400).json({ error: `Password must be at least ${passwords.MIN_LENGTH} characters.` });
  }
  if (Buffer.byteLength(newPassword) > passwords.MAX_BYTES) {
    return res.status(400).json({ error: 'Password is too long.' });
  }

  const invalid = () => res.status(400).json({ error: 'Reset session is invalid or expired. Please request a new OTP.' });
  let payload;
  try {
    payload = readToken(resetToken);
  } catch {
    return invalid();
  }
  if (payload.type !== 'password-reset' || !isText(payload.tokenId)) return invalid();

  // Matching on tokenId and clearing it in the same update makes the token single-use.
  const admin = await Admin.findOneAndUpdate(
    { username: process.env.ADMIN_USERNAME, 'reset.tokenId': payload.tokenId },
    {
      $set: {
        password: await passwords.hash(newPassword),
        // whole seconds, like the token's iat, so logging in straight after a reset works
        passwordChangedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
      },
      $unset: { reset: 1 },
    }
  );
  if (!admin) return invalid();

  // invalidate all sessions for this admin
  try {
    await Session.updateMany({ adminId: admin._id }, { valid: false });
  } catch (err) { console.error('Failed to invalidate sessions:', err.message); }

  res.json({ message: 'Password updated successfully.' });
};

// POST /api/auth/logout
exports.logout = async (req, res) => {
  // token may be in Authorization header or body.token (for keepalive sends)
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : (req.body && req.body.token);
  if (!token) return res.status(400).json({ error: 'No token provided' });

  let payload = {};
  try {
    payload = readToken(token);
  } catch {
    // ignore invalid tokens
  }
  if (payload.jti) await Session.findByIdAndUpdate(payload.jti, { valid: false });

  res.json({ message: 'Logged out' });
};
