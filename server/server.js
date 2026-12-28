require('dotenv').config();
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const app = require('./app');
const connectDB = require('./config/db');
const setupAdmin = require('./utils/setupAdmin');

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set');
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) console.warn('WARNING: JWT_SECRET is short. Use a random value of 32+ characters.');
if (!process.env.CORS_ORIGIN) console.warn('WARNING: CORS_ORIGIN is not set, so any website can call this API.');

connectDB().then(async () => {
  await setupAdmin();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}).catch(err => {
  console.error('Startup failed:', err.message);
  process.exit(1);
});
