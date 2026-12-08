import { getDb } from './database';

export async function readSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await (await getDb()).getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?', key,
  );
  if (!row) return fallback;
  try { return JSON.parse(row.value) as T; }
  catch { throw new Error(`Le réglage « ${key} » est illisible.`); }
}

export async function writeSetting(key: string, value: unknown): Promise<void> {
  await (await getDb()).runAsync(
    'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(value),
  );
}
