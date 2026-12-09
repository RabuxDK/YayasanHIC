import { createDb } from './client';
import { seedAkhlakDatabase } from './seed';

const { db, sqlite } = createDb();
try {
  await seedAkhlakDatabase(db);
  console.log('[hic-akhlak-api] seed selesai.');
} finally {
  sqlite.close();
}
