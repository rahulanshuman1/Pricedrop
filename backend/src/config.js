import 'dotenv/config';

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

export const config = {
  port: Number(process.env.PORT) || 8080,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  cronSecret: process.env.CRON_SECRET,
  corsOrigins: [
    ...list(process.env.CORS_ORIGINS),
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
  ],
  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY,
    subject: process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
  },
  firebaseJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
  proxyTemplate: process.env.FETCH_PROXY_TEMPLATE || '',
  internalCron: process.env.ENABLE_INTERNAL_CRON === 'true',
  maxProductsPerUser: Number(process.env.MAX_PRODUCTS_PER_USER) || 100,
};

export function assertConfig() {
  const missing = [];
  if (!config.mongoUri) missing.push('MONGODB_URI');
  if (!config.jwtSecret || config.jwtSecret.length < 16) missing.push('JWT_SECRET (min 16 chars)');
  if (!config.cronSecret || config.cronSecret.length < 12) missing.push('CRON_SECRET (min 12 chars)');
  if (missing.length) {
    throw new Error(`Missing/invalid environment variables: ${missing.join(', ')}`);
  }
}
