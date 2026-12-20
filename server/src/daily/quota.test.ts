import { expect, test } from 'bun:test';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDb } from '../db/client';
import { dailySettings, dailyUsage } from '../db/schema';
import { defaultSettings } from './model';
import { runQuota } from './quota';

test('Quota CLI uses only an existing database and persists additions with an audit entry', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hic-quota-'));
  const path = join(dir, 'test.sqlite');
  const cli = (...args: string[]) => Bun.spawnSync([process.execPath, 'run', 'quota', ...args], {
    cwd: join(import.meta.dir, '../..'), env: { ...process.env, DATABASE_PATH: path },
  });
  try {
    expect(cli('add', '300').exitCode).not.toBe(0);
    expect(existsSync(path)).toBe(false);
    const { db, sqlite } = createDb(':memory:');
    try {
      db.insert(dailySettings).values({ id: 1, config: defaultSettings }).run();
      writeFileSync(path, sqlite.serialize());
      expect(cli('status').stdout.toString()).toContain('Sisa kuota AI: 300');
      expect(cli('initial', '15').exitCode).toBe(0);
      const added = cli('add', '300');
      expect(added.exitCode).toBe(0);
      expect(added.stdout.toString()).toContain('Sisa kuota AI: 315');
      expect(cli('initial', '5').exitCode).not.toBe(0);
      expect(cli('status').stdout.toString()).toContain('Sisa kuota AI: 315');
      runQuota(sqlite, ['initial', '15']);
      runQuota(sqlite, ['add', '300']);
      for (const raw of ['-1', '0', '0.5', '1e3', '100001', 'abc']) {
        expect(() => runQuota(sqlite, ['add', raw])).toThrow();
      }
      expect(() => runQuota(sqlite, ['add'])).toThrow();
      expect(() => runQuota(sqlite, ['add', '1', '2'])).toThrow();
      expect(() => runQuota(sqlite, ['reset', '10'])).toThrow();
      expect(db.select().from(dailyUsage).all()).toHaveLength(2);
      expect(runQuota(sqlite, ['status'])).toEqual({ balance: 315 });
      sqlite.exec("CREATE TRIGGER deny_log BEFORE INSERT ON daily_usage BEGIN SELECT RAISE(ABORT, 'log failed'); END;");
      expect(() => runQuota(sqlite, ['add', '10'])).toThrow('log failed');
      expect(runQuota(sqlite, ['status'])).toEqual({ balance: 315 });
    } finally {
      sqlite.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}, 30000);
