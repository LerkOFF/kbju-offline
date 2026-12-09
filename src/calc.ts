// Расчёт нормы, те же формулы, что на сайте кбжу.online

export type Sex = 'm' | 'f';
export type Goal = 'lose' | 'keep' | 'gain';

export type Profile = {
  sex: Sex;
  age: number;
  height: number; // см
  weight: number; // кг
  activity: number; // коэффициент
  goal: Goal;
  pace: number; // кг в неделю
};

export type Norm = { kcal: number; p: number; f: number; c: number; bmr: number; tdee: number; floored: boolean };

export const ACTIVITY = [
  { k: 1.2, t: 'Почти не двигаюсь', d: 'Офис, машина, тренировок нет' },
  { k: 1.375, t: 'Лёгкая', d: '1-3 тренировки в неделю или много хожу' },
  { k: 1.55, t: 'Средняя', d: '3-5 тренировок в неделю' },
  { k: 1.725, t: 'Высокая', d: '6-7 тренировок или физическая работа' },
  { k: 1.9, t: 'Очень высокая', d: 'Спорт дважды в день, тяжёлый труд' },
];

export const GOALS: { v: Goal; t: string }[] = [
  { v: 'lose', t: 'Похудеть' },
  { v: 'keep', t: 'Держать вес' },
  { v: 'gain', t: 'Набрать' },
];

export const PACE: Record<'lose' | 'gain', { v: number; t: string }[]> = {
  lose: [
    { v: 0.25, t: '0,25 кг/нед' },
    { v: 0.5, t: '0,5 кг/нед' },
    { v: 0.75, t: '0,75 кг/нед' },
  ],
  gain: [
    { v: 0.15, t: '0,15 кг/нед' },
    { v: 0.25, t: '0,25 кг/нед' },
    { v: 0.5, t: '0,5 кг/нед' },
  ],
};

export const DEFAULT_NORM: Norm = { kcal: 2000, p: 100, f: 65, c: 250, bmr: 0, tdee: 0, floored: false };

// Миффлин - Сан Жеор
export function bmr(p: Profile) {
  return 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
}

export function norm(p: Profile): Norm {
  const base = bmr(p);
  const tdee = base * p.activity;
  const pace = p.goal === 'keep' ? 0 : p.pace || 0.5;
  const delta = (pace * 7700) / 7; // 1 кг жира около 7700 ккал
  let kcal = p.goal === 'lose' ? tdee - delta : p.goal === 'gain' ? tdee + delta : tdee;
  const floor = p.sex === 'm' ? 1500 : 1200;
  const floored = kcal < floor;
  if (floored) kcal = floor;
  kcal = Math.round(kcal / 10) * 10;

  // Белок от веса, при ИМТ больше 30 от веса при ИМТ 27
  const h = p.height / 100;
  const bmi = p.weight / (h * h);
  const refW = bmi > 30 ? 27 * h * h : p.weight;
  const prot = Math.round(refW * (p.goal === 'keep' ? 1.5 : 1.8));
  const fat = Math.round(Math.max(refW * 0.7, (kcal * (p.goal === 'gain' ? 0.25 : 0.28)) / 9));
  const carbs = Math.max(50, Math.round((kcal - prot * 4 - fat * 9) / 4));
  return { kcal, p: prot, f: fat, c: carbs, bmr: Math.round(base), tdee: Math.round(tdee), floored };
}

export function validProfile(p: Partial<Profile>): p is Profile {
  return (
    (p.sex === 'm' || p.sex === 'f') &&
    !!p.age && p.age >= 14 && p.age <= 100 &&
    !!p.height && p.height >= 120 && p.height <= 230 &&
    !!p.weight && p.weight >= 35 && p.weight <= 250 &&
    !!p.activity && !!p.goal
  );
}

// Норма, которую человек задал сам. Б/Ж/У необязательны: недостающие делим от калорий
// (белки 25%, жиры 30%, остальное углеводы), уже заданные вычитаем
export type ManualNorm = { kcal: number; p?: number; f?: number; c?: number };

export const validManual = (m: Partial<ManualNorm>) => !!m.kcal && m.kcal >= 800 && m.kcal <= 6000 && [m.p, m.f, m.c].every((x) => x === undefined || (x >= 0 && x <= 600));

export function manualNorm(m: ManualNorm): Norm {
  const p = m.p ?? Math.round((m.kcal * 0.25) / 4);
  const f = m.f ?? Math.round((m.kcal * 0.3) / 9);
  const c = m.c ?? Math.max(0, Math.round((m.kcal - p * 4 - f * 9) / 4));
  return { kcal: Math.round(m.kcal), p, f, c, bmr: 0, tdee: 0, floored: false };
}
