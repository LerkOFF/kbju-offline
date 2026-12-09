import type { SQLiteDatabase } from 'expo-sqlite';
import { userDb } from './userDb';

export type Source = 'generic' | 'off' | 'brand' | 'custom';

export type Product = {
  key: string; // источник и id: off:123, custom:5
  source: Source;
  code: string;
  name: string;
  brand: string;
  qty: string;
  cat: string;
  kcal: number;
  p: number;
  f: number;
  c: number;
  recipe?: boolean; // своё блюдо из ингредиентов
  portion?: number; // вес порции, г, если у блюда указаны порции
};

type Row = Omit<Product, 'key' | 'source'> & { id: number; source: 'generic' | 'off' | 'brand'; rank?: number };

const toProduct = ({ rank, ...r }: Row): Product => ({ ...r, key: `${r.source}:${r.id}`, code: r.code || '', brand: r.brand || '', qty: r.qty || '' });

// Тот же разбор текста, что у сборки базы (db/tools/build.py: norm)
export function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\./g, (_, i: number, str: string) => (/\d/.test(str[i - 1] || '') && /\d/.test(str[i + 1] || '') ? '.' : ' '))
    .replace(/[^0-9a-z\u00c0-\u024fа-я_.]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export const isBarcode = (q: string) => /^\d{8,14}$/.test(q.trim());

// Окончания русских слов: «молоко», «молоке», «молока» ищутся одним началом «молок»
const ENDINGS = ['иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие', 'ый', 'ий', 'ой', 'ей', 'ую', 'юю', 'ом', 'ем', 'ам', 'ям', 'ах', 'ях', 'ов', 'ев', 'ы', 'и', 'а', 'я', 'о', 'е', 'у', 'ю', 'ь', 'й'];

export function stem(w: string) {
  if (w.length < 5 || !/^[а-я]+$/.test(w)) return w;
  for (const e of ENDINGS) if (w.endsWith(e) && w.length - e.length >= 4) return w.slice(0, -e.length);
  return w;
}

// Предлоги и союзы в похожих результатах только мешают: «на» и «без» есть в сотнях названий
const STOP = new Set(['на', 'с', 'со', 'в', 'во', 'и', 'из', 'для', 'по', 'к', 'без']);

const ftsQuery = (terms: string[], op: ' ' | ' OR ') => terms.map((w) => `"${w.replace(/"/g, '')}"*`).join(op);

const SQL = `SELECT p.*, products_fts.text AS t FROM products_fts JOIN products p ON p.id = products_fts.rowid
     WHERE products_fts MATCH ?
     ORDER BY p.rank, bm25(products_fts), length(p.name)
     LIMIT ?`;

export async function searchProducts(db: SQLiteDatabase, q: string, limit = 60): Promise<Product[]> {
  const s = norm(q);
  if (!s) return [];
  if (isBarcode(s)) return byCode(db, s);
  const terms = [...new Set(s.split(' ').map(stem))];
  const own = userDb.searchCustom(terms.join(' '));
  // главный продукт («мука» - пшеничная в/с), без марки, с маркой, товары без марки
  const rows = await db.getAllAsync<Row & { t: string }>(SQL, [ftsQuery(terms, ' '), limit]);
  // Все слова сразу нашлись мало где: добавляем похожие, где совпало больше слов из запроса
  const main = terms.filter((w) => !STOP.has(w));
  if (main.length > 1 && rows.length < 15) {
    const seen = new Set(rows.map((r) => r.id));
    // первое слово обычно сам продукт («творог без сахара»), оно весит больше
    const has = (t: string, w: string) => (' ' + t).includes(' ' + w);
    const hits = (t: string) => main.filter((w) => has(t, w)).length + (has(t, main[0]) ? 0.5 : 0);
    const more = (await db.getAllAsync<Row & { t: string }>(SQL, [ftsQuery(main, ' OR '), 400]))
      .filter((r) => !seen.has(r.id))
      .map((r, i) => ({ r, n: hits(r.t), i }))
      .sort((a, b) => b.n - a.n || a.i - b.i)
      .slice(0, limit - rows.length)
      .map((x) => x.r);
    rows.push(...more);
  }
  return [...own, ...rows.map(({ t, ...r }) => toProduct(r))];
}

export async function byCode(db: SQLiteDatabase, code: string): Promise<Product[]> {
  const own = userDb.customByCode(code);
  const rows = await db.getAllAsync<Row>('SELECT * FROM products WHERE code = ?', [code]);
  return [...own, ...rows.map(toProduct)];
}

export async function productsInfo(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM meta');
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { version: m.version || '', generic: Number(m.generic || 0), off: Number(m.off || 0) };
}
