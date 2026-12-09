import { openDatabaseSync } from 'expo-sqlite';
import type { Meal } from './format';
import type { Product } from './products';

// Данные пользователя живут отдельно от базы продуктов: её можно заменить новой версией, дневник останется
const db = openDatabaseSync('user.db');

db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,          -- ГГГГ-ММ-ДД
    meal TEXT NOT NULL,
    product_key TEXT NOT NULL,
    code TEXT, name TEXT NOT NULL, brand TEXT,
    grams REAL NOT NULL,
    kcal REAL NOT NULL, p REAL NOT NULL, f REAL NOT NULL, c REAL NOT NULL,  -- на 100 г, снимок на момент записи
    created INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS entries_day ON entries(day);
  CREATE TABLE IF NOT EXISTS custom (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT, name TEXT NOT NULL, brand TEXT, qty TEXT,
    kcal REAL NOT NULL, p REAL NOT NULL, f REAL NOT NULL, c REAL NOT NULL,
    search TEXT NOT NULL,
    created INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS custom_code ON custom(code);
`);

export type Entry = {
  id: number;
  day: string;
  meal: Meal;
  product_key: string;
  code: string;
  name: string;
  brand: string;
  grams: number;
  kcal: number;
  p: number;
  f: number;
  c: number;
  created: number;
};

export type Totals = { kcal: number; p: number; f: number; c: number };

export const ofGrams = (x: { kcal: number; p: number; f: number; c: number }, g: number): Totals => ({
  kcal: (x.kcal * g) / 100,
  p: (x.p * g) / 100,
  f: (x.f * g) / 100,
  c: (x.c * g) / 100,
});

type CustomRow = { id: number; code: string | null; name: string; brand: string | null; qty: string | null; kcal: number; p: number; f: number; c: number };

const customToProduct = (r: CustomRow): Product => ({
  key: `custom:${r.id}`,
  source: 'custom',
  code: r.code || '',
  name: r.name,
  brand: r.brand || '',
  qty: r.qty || '',
  cat: 'Мои продукты',
  kcal: r.kcal,
  p: r.p,
  f: r.f,
  c: r.c,
});

export const userDb = {
  get<T>(key: string, fallback: T): T {
    const r = db.getFirstSync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [key]);
    if (!r) return fallback;
    try {
      return JSON.parse(r.value) as T;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown) {
    db.runSync('INSERT INTO kv(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, JSON.stringify(value)]);
  },

  entries(day: string): Entry[] {
    return db.getAllSync<Entry>('SELECT * FROM entries WHERE day = ? ORDER BY created', [day]).map((e) => ({ ...e, code: e.code || '', brand: e.brand || '' }));
  },
  addEntry(day: string, meal: Meal, pr: Product, grams: number) {
    db.runSync(
      'INSERT INTO entries(day, meal, product_key, code, name, brand, grams, kcal, p, f, c, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [day, meal, pr.key, pr.code, pr.name, pr.brand, grams, pr.kcal, pr.p, pr.f, pr.c, Date.now()]
    );
  },
  updateEntry(id: number, meal: Meal, grams: number) {
    db.runSync('UPDATE entries SET meal = ?, grams = ? WHERE id = ?', [meal, grams, id]);
  },
  deleteEntry(id: number) {
    db.runSync('DELETE FROM entries WHERE id = ?', [id]);
  },
  // Недавние продукты для пустого поиска: последний снимок каждого продукта
  recent(limit = 30): Product[] {
    return db
      .getAllSync<Entry>(
        `SELECT e.* FROM entries e JOIN (SELECT product_key, MAX(created) AS m FROM entries GROUP BY product_key) last
         ON last.product_key = e.product_key AND last.m = e.created ORDER BY e.created DESC LIMIT ?`,
        [limit]
      )
      .map((e) => ({
        key: e.product_key,
        source: e.product_key.split(':')[0] as Product['source'],
        code: e.code || '',
        name: e.name,
        brand: e.brand || '',
        qty: '',
        cat: '',
        kcal: e.kcal,
        p: e.p,
        f: e.f,
        c: e.c,
      }));
  },
  // Дни, в которые что-то записано, с суммой калорий: для истории
  days(limit = 60): { day: string; kcal: number }[] {
    return db.getAllSync('SELECT day, SUM(kcal * grams / 100) AS kcal FROM entries GROUP BY day ORDER BY day DESC LIMIT ?', [limit]);
  },

  addCustom(x: { code: string; name: string; brand: string; qty: string; kcal: number; p: number; f: number; c: number }, search: string): Product {
    const r = db.runSync('INSERT INTO custom(code, name, brand, qty, kcal, p, f, c, search, created) VALUES (?,?,?,?,?,?,?,?,?,?)', [
      x.code || null, x.name, x.brand, x.qty, x.kcal, x.p, x.f, x.c, search, Date.now(),
    ]);
    return customToProduct({ id: Number(r.lastInsertRowId), ...x });
  },
  searchCustom(normalized: string): Product[] {
    const words = normalized.split(' ').filter(Boolean);
    if (!words.length) return [];
    const where = words.map(() => "(' ' || search) LIKE ?").join(' AND ');
    return db
      .getAllSync<CustomRow>(`SELECT * FROM custom WHERE ${where} ORDER BY created DESC LIMIT 20`, words.map((w) => `% ${w}%`))
      .map(customToProduct);
  },
  customByCode(code: string): Product[] {
    return db.getAllSync<CustomRow>('SELECT * FROM custom WHERE code = ? ORDER BY created DESC', [code]).map(customToProduct);
  },
};
