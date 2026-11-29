import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import cron from 'node-cron';
import { config, assertConfig } from './config.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import dropRoutes from './routes/drops.js';
import deviceRoutes from './routes/devices.js';
import cronRoutes from './routes/cron.js';
import { runCheckCycle } from './services/checker.js';

assertConfig();

const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy
app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`Origin ${origin} not allowed`));
    },
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Cron-Secret'],
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(morgan('tiny'));

app.get('/', (_req, res) => res.json({ name: 'pricedrop-api', ok: true }));
app.get('/health', (_req, res) =>
  res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
    ok: mongoose.connection.readyState === 1,
    uptime: Math.round(process.uptime()),
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/drops', dropRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/cron', cronRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = /not allowed/.test(err.message) ? 403 : err.status || 500;
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong' : err.message });
});

await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 15000 });
console.log('[db] connected');

const server = app.listen(config.port, () => console.log(`[api] listening on :${config.port}`));

if (config.internalCron) {
  cron.schedule('*/10 * * * *', () => runCheckCycle().catch((e) => console.error('[cron]', e)));
  console.log('[cron] internal scheduler enabled (every 10 min)');
}

const shutdown = () => {
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
