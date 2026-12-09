import { openDatabaseSync } from 'expo-sqlite';
import { DEFAULT_NORM, manualNorm, ManualNorm, norm as calcNorm, Norm, Profile, validManual, validProfile } from './calc';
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
  CREATE TABLE IF NOT EXISTS recipe_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipe_id INTEGER NOT NULL,
    pos INTEGER NOT NULL,
    product_key TEXT NOT NULL,
    name TEXT NOT NULL, brand TEXT,
    grams REAL NOT NULL,
    kcal REAL NOT NULL, p REAL NOT NULL, f REAL NOT NULL, c REAL NOT NULL  -- на 100 г, снимок на момент добавления
  );
  CREATE INDEX IF NOT EXISTS recipe_items_recipe ON recipe_items(recipe_id);
`);

// Версия 1.1: свои блюда хранятся в той же таблице custom, что и свои продукты
if (!db.getAllSync<{ name: string }>('PRAGMA table_info(custom)').some((c) => c.name === 'kind')) {
  db.execSync(`
    ALTER TABLE custom ADD COLUMN kind TEXT NOT NULL DEFAULT 'product';  -- product или recipe
    ALTER TABLE custom ADD COLUMN yield REAL;                            -- вес готового блюда, г
    ALTER TABLE custom ADD COLUMN portions REAL;                         -- на сколько порций
  `);
}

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

type CustomRow = {
  id: number;
  code: string | null;
  name: string;
  brand: string | null;
  qty: string | null;
  kcal: number;
  p: number;
  f: number;
  c: number;
  kind?: string | null;
  yield?: number | null;
  portions?: number | null;
};

const customToProduct = (r: CustomRow): Product => {
  const recipe = r.kind === 'recipe';
  return {
    key: `custom:${r.id}`,
    source: 'custom',
    code: r.code || '',
    name: r.name,
    brand: r.brand || '',
    qty: r.qty || '',
    cat: recipe ? 'Мои блюда' : 'Мои продукты',
    kcal: r.kcal,
    p: r.p,
    f: r.f,
    c: r.c,
    recipe,
    portion: recipe && r.yield && r.portions && r.portions > 0 ? Math.round(r.yield / r.portions) : undefined,
  };
};

const customId = (key: string) => (key.startsWith('custom:') ? Number(key.slice(7)) : NaN);

// Ингредиент блюда: снимок КБЖУ на 100 г, чтобы блюдо не менялось при обновлении базы
export type RecipeItem = { product_key: string; name: string; brand: string; grams: number; kcal: number; p: number; f: number; c: number };

// Итог блюда: сырой вес, всё блюдо и пересчёт на 100 г готового (по весу готового, если он указан)
export function recipeTotals(items: RecipeItem[], cooked?: number) {
  const total = items.reduce(
    (s, i) => {
      const x = ofGrams(i, i.grams);
      return { kcal: s.kcal + x.kcal, p: s.p + x.p, f: s.f + x.f, c: s.c + x.c };
    },
    { kcal: 0, p: 0, f: 0, c: 0 }
  );
  const raw = items.reduce((s, i) => s + i.grams, 0);
  const weight = cooked && cooked > 0 ? cooked : raw;
  const k = weight > 0 ? 100 / weight : 0;
  return { raw, weight, total, per100: { kcal: total.kcal * k, p: total.p * k, f: total.f * k, c: total.c * k } };
}

const r1 = (x: number) => Math.round(x * 10) / 10;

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
  addEntry(day: string, meal: Meal, pr: Product, grams: number): number {
    return db.runSync(
      'INSERT INTO entries(day, meal, product_key, code, name, brand, grams, kcal, p, f, c, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [day, meal, pr.key, pr.code, pr.name, pr.brand, grams, pr.kcal, pr.p, pr.f, pr.c, Date.now()]
    ).lastInsertRowId;
  },
  updateEntry(id: number, meal: Meal, grams: number) {
    db.runSync('UPDATE entries SET meal = ?, grams = ? WHERE id = ?', [meal, grams, id]);
  },
  deleteEntry(id: number) {
    db.runSync('DELETE FROM entries WHERE id = ?', [id]);
  },
  // вернуть удалённую запись как была: тот же id и время, порядок в дне не меняется
  restoreEntry(e: Entry) {
    db.runSync(
      'INSERT OR REPLACE INTO entries(id, day, meal, product_key, code, name, brand, grams, kcal, p, f, c, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [e.id, e.day, e.meal, e.product_key, e.code, e.name, e.brand, e.grams, e.kcal, e.p, e.f, e.c, e.created]
    );
  },
  moveEntry(id: number, meal: Meal) {
    db.runSync('UPDATE entries SET meal = ? WHERE id = ?', [meal, id]);
  },
  copyEntry(e: Entry): number {
    return db.runSync(
      'INSERT INTO entries(day, meal, product_key, code, name, brand, grams, kcal, p, f, c, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [e.day, e.meal, e.product_key, e.code, e.name, e.brand, e.grams, e.kcal, e.p, e.f, e.c, Date.now()]
    ).lastInsertRowId;
  },
  // Недавние продукты для пустого поиска: последний снимок каждого продукта
  recent(limit = 30): Product[] {
    return db
      .getAllSync<Entry>(
        `SELECT e.* FROM entries e JOIN (SELECT product_key, MAX(created) AS m FROM entries GROUP BY product_key) last
         ON last.product_key = e.product_key AND last.m = e.created ORDER BY e.created DESC LIMIT ?`,
        [limit]
      )
      // свой продукт или блюдо берём живыми: после правки в недавних сразу новые КБЖУ
      .map((e) => this.customById(customId(e.product_key)) || {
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
      });
  },
  // Дни, в которые что-то записано, с суммой калорий: для истории
  // калории по дням за промежуток, для точек в полоске недели
  daysBetween(from: string, to: string): Record<string, number> {
    const rows = db.getAllSync<{ day: string; kcal: number }>('SELECT day, SUM(kcal * grams / 100) AS kcal FROM entries WHERE day BETWEEN ? AND ? GROUP BY day', [from, to]);
    return Object.fromEntries(rows.map((r) => [r.day, r.kcal]));
  },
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
  customById(id: number): Product | null {
    if (!(id > 0)) return null;
    const r = db.getFirstSync<CustomRow>('SELECT * FROM custom WHERE id = ?', [id]);
    return r ? customToProduct(r) : null;
  },
  customRaw(id: number) {
    return db.getFirstSync<CustomRow>('SELECT * FROM custom WHERE id = ?', [id]);
  },
  listCustom(kind: 'product' | 'recipe'): Product[] {
    return db.getAllSync<CustomRow>('SELECT * FROM custom WHERE kind = ? ORDER BY created DESC', [kind]).map(customToProduct);
  },
  updateCustom(id: number, x: { code: string; name: string; brand: string; qty: string; kcal: number; p: number; f: number; c: number }, search: string) {
    db.runSync('UPDATE custom SET code = ?, name = ?, brand = ?, qty = ?, kcal = ?, p = ?, f = ?, c = ?, search = ? WHERE id = ?', [
      x.code || null, x.name, x.brand, x.qty, x.kcal, x.p, x.f, x.c, search, id,
    ]);
  },
  // Удаление не трогает дневник: в записях свой снимок КБЖУ
  deleteCustom(id: number) {
    db.withTransactionSync(() => {
      db.runSync('DELETE FROM recipe_items WHERE recipe_id = ?', [id]);
      db.runSync('DELETE FROM custom WHERE id = ?', [id]);
    });
  },
  recipeItems(id: number): RecipeItem[] {
    return db
      .getAllSync<RecipeItem>('SELECT product_key, name, brand, grams, kcal, p, f, c FROM recipe_items WHERE recipe_id = ? ORDER BY pos', [id])
      .map((i) => ({ ...i, brand: i.brand || '' }));
  },
  saveRecipe(x: { id?: number; name: string; cooked?: number; portions?: number; items: RecipeItem[] }, search: string): Product {
    const t = recipeTotals(x.items, x.cooked);
    const v = [x.name, r1(t.per100.kcal), r1(t.per100.p), r1(t.per100.f), r1(t.per100.c), x.cooked || null, x.portions || null] as const;
    let id = x.id || 0;
    db.withTransactionSync(() => {
      if (id) {
        db.runSync('UPDATE custom SET name = ?, kcal = ?, p = ?, f = ?, c = ?, yield = ?, portions = ?, search = ? WHERE id = ?', [...v, search, id]);
        db.runSync('DELETE FROM recipe_items WHERE recipe_id = ?', [id]);
      } else {
        const r = db.runSync(
          "INSERT INTO custom(kind, code, name, brand, qty, kcal, p, f, c, yield, portions, search, created) VALUES ('recipe', NULL, ?, '', '', ?, ?, ?, ?, ?, ?, ?, ?)",
          [...v, search, Date.now()]
        );
        id = Number(r.lastInsertRowId);
      }
      x.items.forEach((i, pos) =>
        db.runSync('INSERT INTO recipe_items(recipe_id, pos, product_key, name, brand, grams, kcal, p, f, c) VALUES (?,?,?,?,?,?,?,?,?,?)', [
          id, pos, i.product_key, i.name, i.brand, i.grams, i.kcal, i.p, i.f, i.c,
        ])
      );
    });
    return this.customById(id)!;
  },

  // Норма на день: заданная вручную, рассчитанная по профилю или пример
  norm(): { n: Norm; kind: 'manual' | 'calc' | 'default' } {
    const manual = this.get<Partial<ManualNorm> | null>('manualNorm', null);
    if (this.get<string>('normMode', 'calc') === 'manual' && manual && validManual(manual)) return { n: manualNorm(manual as ManualNorm), kind: 'manual' };
    const profile = this.get<Partial<Profile>>('profile', {});
    if (validProfile(profile)) return { n: calcNorm(profile), kind: 'calc' };
    return { n: DEFAULT_NORM, kind: 'default' };
  },

  customByCode(code: string): Product[] {
    return db.getAllSync<CustomRow>('SELECT * FROM custom WHERE code = ? ORDER BY created DESC', [code]).map(customToProduct);
  },
};
