const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const imageRoutes = require('./routes/images');
const corsOrigin = require('./utils/corsOrigin');
const { notFound, errorHandler } = require('./middleware/errors');

const app = express();

// One hop is the most we can trust without knowing the chain. The rate limiter and
// session log use utils/clientIp.js, which explains how the real address is found.
app.set('trust proxy', 1);

app.use(helmet()); // also removes x-powered-by
app.use(cors({
  origin: corsOrigin(process.env.CORS_ORIGIN),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
}));
app.use(express.json({ limit: '100kb' }));

app.use('/api', imageRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
