import { createDb } from './db/client';
import { seedDatabase } from './db/seed';
import { createRapotApp } from './app';

const port = Number(process.env.PORT || 4100);
const hostname = process.env.HOST || '127.0.0.1';
const cookieSecure = process.env.COOKIE_SECURE === 'true';
const corsOrigins = (
  process.env.CORS_ORIGIN ||
  'http://localhost:4321,http://127.0.0.1:4321,https://hicgroup.or.id'
)
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const { db, sqlite } = createDb();
await seedDatabase(db);

const app = createRapotApp({ db, cookieSecure, corsOrigins });
app.listen({ hostname, port });

console.log(`[hic-rapot-api] listening on http://${hostname}:${port}/api/rapot`);

function shutdown() {
  sqlite.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
