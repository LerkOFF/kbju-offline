import { useColorScheme } from 'react-native';

// Тема «клубничный йогурт»: пудровый фон, ягодный акцент, белки коралловые, жиры медовые, углеводы лавандовые
const light = {
  bg: '#fff6f8',
  surface: '#ffffff',
  surface2: '#fdeef3',
  ink: '#3b1f2f',
  muted: '#93727f',
  line: '#f6dfe7',
  accent: '#ec4f8b',
  accent2: '#ffe3ee',
  accentInk: '#ffffff',
  lav: '#9b8afb',
  lav2: '#efebff',
  prot: '#ff8466',
  fat: '#f3b23a',
  carb: '#8b7cf6',
  danger: '#e5484d',
  ok: '#2fb98a',
  shadow: '#c2185b',
  glass: 'rgba(255,255,255,0.94)',
  hero: ['#ffd9e7', '#ffe9dc', '#ebe4ff'] as readonly [string, string, string],
  heroInk: '#3b1f2f',
};

const dark: typeof light = {
  bg: '#1a1117',
  surface: '#261a22',
  surface2: '#33232d',
  ink: '#fbeef4',
  muted: '#bfa2b1',
  line: '#3d2a35',
  accent: '#ff7aae',
  accent2: '#4a2338',
  accentInk: '#2a0e1c',
  lav: '#b3a6ff',
  lav2: '#2f2944',
  prot: '#ff9e85',
  fat: '#ffc85a',
  carb: '#a99bff',
  danger: '#ff6b7a',
  ok: '#5ed3a6',
  shadow: '#000000',
  glass: 'rgba(38,26,34,0.96)',
  hero: ['#4d2239', '#3d2530', '#302848'] as const,
  heroInk: '#fbeef4',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const radius = { card: 28, field: 18, chip: 999, row: 22 };
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };

// Мягкая цветная тень вместо серой
export const shadow = (t: Theme, k = 1) => ({
  shadowColor: t.shadow,
  shadowOpacity: 0.08 * k,
  shadowRadius: 16 * k,
  shadowOffset: { width: 0, height: 6 * k },
  elevation: 3 * k,
});
