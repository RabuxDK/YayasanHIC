import { Database } from 'bun:sqlite';
import { resolve } from 'node:path';
import { databasePath } from '../db/client';

const help = 'Gunakan bun run quota status, bun run quota add 300, atau bun run quota initial 300.';

export function runQuota(sqlite: Database, args: string[]) {
  const [action, raw] = args;
  const readBalance = () => {
    const row = sqlite.query<{ balance: number }, []>(
      'SELECT balance FROM daily_settings WHERE id = 1',
    ).get();
    if (!row) throw new Error('Jalankan API Daily Plan terlebih dahulu.');
    return row.balance;
  };
  if (action === 'status' && args.length === 1) return { balance: readBalance() };
  if ((action !== 'add' && action !== 'initial') || args.length !== 2) throw new Error(help);
  const initial = action === 'initial';
  const amount = Number(raw);
  if (!/^\d+$/.test(raw) || amount > 100000 || (!initial && amount === 0)) {
    throw new Error('Masukkan bilangan bulat dari ' + (initial ? 0 : 1) + ' sampai 100000.');
  }

  return sqlite.transaction(() => {
    const before = readBalance();
    if (initial && sqlite.query('SELECT 1 FROM daily_usage LIMIT 1').get()) {
      throw new Error('Kuota awal hanya dapat ditetapkan sebelum transaksi pertama.');
    }
    const balance = initial ? amount : before + amount;
    if (!Number.isSafeInteger(balance)) throw new Error('Saldo di luar batas yang didukung.');
    sqlite.run('UPDATE daily_settings SET balance = ? WHERE id = 1', [balance]);
    sqlite.run('INSERT INTO daily_usage (actor, change, reason, created_at) VALUES (?, ?, ?, ?)', [
      'Pengembang', balance - before, initial ? 'Kuota awal ' + amount : 'Isi ulang', new Date().toISOString(),
    ]);
    return { before, balance };
  }).immediate();
}

function main(args: string[]) {
  if (!args.length || args[0] === '--help') {
    console.log(help);
    return;
  }
  const path = resolve(databasePath());
  console.log('Database: ' + path);
  const sqlite = new Database(path, args[0] === 'status'
    ? { readonly: true }
    : { readwrite: true, create: false });
  try {
    sqlite.exec('PRAGMA busy_timeout = 5000;');
    const result = runQuota(sqlite, args);
    if ('before' in result) console.log('Saldo sebelumnya: ' + result.before);
    console.log('Sisa kuota AI: ' + result.balance);
  } finally {
    sqlite.close();
  }
}

if (import.meta.main) {
  try {
    main(Bun.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : 'Perintah kuota gagal.');
    process.exitCode = 1;
  }
}
