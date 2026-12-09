import { resolve } from 'node:path';
import { createAkhlakApp } from './app';
import { createDb } from './db/client';
import { seedAkhlakDatabase } from './db/seed';

const host = process.env.AKHLAK_HOST || '127.0.0.1';
const port = Number(process.env.AKHLAK_PORT || 4200);
const staticDir = process.env.AKHLAK_STATIC_DIR || resolve(import.meta.dir, '../../dist');

const { db } = createDb();
await seedAkhlakDatabase(db);

const app = createAkhlakApp(db, { staticDir });

app.listen({ hostname: host, port });
console.log(`[hic-rapor-akhlak] server listening on http://${host}:${port} (static: ${staticDir})`);
