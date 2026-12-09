export const fmt = (n: number, d = 0) =>
  Number(n || 0).toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: d });

export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export const MEALS = ['Завтрак', 'Обед', 'Перекус', 'Ужин'] as const;
export type Meal = (typeof MEALS)[number];

export function mealByTime(d = new Date()): Meal {
  const h = d.getHours();
  return h < 11 ? 'Завтрак' : h < 16 ? 'Обед' : h < 18 ? 'Перекус' : 'Ужин';
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const shiftDay = (k: string, n: number) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export function dayLabel(k: string) {
  if (k === dayKey()) return 'Сегодня';
  if (k === shiftDay(dayKey(), -1)) return 'Вчера';
  const d = fromKey(k);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

// Вес упаковки в граммах из подписи вроде «900 г», «1 л», «400ml»
export function packGrams(qty: string): number | null {
  const m = /(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|г|g|мл|ml|л|l)(?![a-zа-яё])/i.exec(qty || '');
  if (!m) return null;
  const v = parseFloat(m[1].replace(',', '.'));
  const u = m[2].toLowerCase();
  const g = u === 'кг' || u === 'kg' || u === 'л' || u === 'l' ? v * 1000 : v;
  return g >= 5 && g <= 5000 ? Math.round(g) : null;
}
